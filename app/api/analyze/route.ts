import { GoogleGenAI, MediaResolution, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
// Free models to try, in order. Each free model has its own daily limit,
// so if one is used up (429), busy (503) or retired (404), the next one is tried.
// Check the exact names in Google AI Studio's model list.
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"];

// Problems where trying a different model might help
const TRY_NEXT = /429|RESOURCE_EXHAUSTED|quota|rate limit|503|UNAVAILABLE|overloaded|high demand|404|not found|is not supported/i;

export const maxDuration = 30;

type Kind = "litter" | "refund" | "steps";

const PROMPTS = {
  litter: `You check photos for a litter-awareness game.
Look for real litter or garbage outdoors (cigarette butts, food wrappers, drink containers, plastic bags, cans, paper).
Name each kind of litter you can see and count how many of each.
Use short, plain, lowercase, singular names, for example:
"plastic bottle", "can", "cigarette butt", "food wrapper", "plastic bag", "paper", "glass bottle", "other litter".
Reply with this JSON only:
{"accepted": true or false,
 "items": [{"type": "plastic bottle", "count": 1}],
 "reason": "friendly, max 10 words"}
Set accepted to false and items to [] if there is no litter, if it is a photo of a screen,
or if a person is the main subject.`,

  steps: `You read screenshots for a walking game.
Decide whether the picture is a screenshot of the steps screen of a health or fitness app
(for example Apple Health, Health Connect, Google Fit, Samsung Health or Fitbit) that shows how many steps were walked in ONE day.
Today's date is {TODAY}.
Read the total number of steps for that day.
Reply with this JSON only:
{"accepted": true or false,
 "steps": the total steps for that one day as a whole number (0 if you cannot read it),
 "is_today": true only if the screenshot clearly shows today (it says "Today" or shows today's date), otherwise false,
 "reason": "friendly, max 10 words"}
Set accepted to false if it is not a steps screen, if it is a photo of another screen or of paper, or if the number is not clearly readable.
If the screen shows a week or month chart, read only today's number.`,

  refund: `You check photos for a recycling game.
Decide whether the photo shows the refund screen of a drink-container
return machine, and read the refund amount.
Reply with this JSON only:
{"accepted": true or false,
 "amount": refund in dollars as a number (0 if not readable),
 "reason": "friendly, max 10 words"}`,
};

// Ask one model. Try the fast settings first. If this model rejects those settings, retry once with plain settings.
async function askGemini(model: string, kind: Kind, image: string, today: string) {
  const contents = [{ inlineData: { mimeType: "image/jpeg", data: image } }, { text: PROMPTS[kind].replace("{TODAY}", today) }];
  try {
    return await ai.models.generateContent({
      model,
      contents,
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 1024, // thinking tokens can count here, so keep some room
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        mediaResolution: MediaResolution.MEDIA_RESOLUTION_MEDIUM, // detail to count small items like cigarette butts
      },
    });
  } catch (err) {
    // A limit, busy or missing model won't be fixed by plain settings, so don't waste a second request
    if (TRY_NEXT.test(String(err))) throw err;
    console.warn(`Fast settings failed on ${model}, retrying with defaults:`, err);
    return await ai.models.generateContent({
      model,
      contents,
      config: { responseMimeType: "application/json" },
    });
  }
}

// Go down the list of models until one answers
async function askWithBackup(kind: Kind, image: string, today: string) {
  let lastErr: unknown;
  for (const model of MODELS) {
    try {
      const response = await askGemini(model, kind, image, today);
      console.log(`Answered by ${model}`);
      return response;
    } catch (err) {
      lastErr = err;
      if (!TRY_NEXT.test(String(err))) throw err; // a different problem, such as a bad key: stop here
      console.warn(`${model} not available right now, trying the next model`);
    }
  }
  throw lastErr; // every model is used up or busy
}

export async function POST(req: Request) {
  const { kind, image, today } = await req.json();

  // Check what the page sent before calling the AI
  if (kind !== "litter" && kind !== "refund" && kind !== "steps") {
    return Response.json({ error: "Unknown kind" }, { status: 400 });
  }
  if (typeof image !== "string" || image.length === 0) {
    return Response.json({ error: "No photo sent" }, { status: 400 });
  }
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ error: "GEMINI_API_KEY is missing" }, { status: 500 });
  }

  try {
    const t0 = Date.now();
    const response = await askWithBackup(kind, image, typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date().toISOString().slice(0, 10));
    console.log(`Gemini took ${Date.now() - t0} ms`);

    const clean = (response.text ?? "").replace(/```json|```/g, "").trim();
    return Response.json(JSON.parse(clean || "{}"));
  } catch (err) {
    console.error("Gemini error:", err); // the full error shows up in your terminal
    const detail = (err instanceof Error ? err.message : String(err)).slice(0, 400);

    // Turn the most common problems into a plain message the player can understand
    let error = "The AI check failed. Please try again.";
    let status = 500;
    if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(detail)) {
      error = "All the free AI models are used up for now. Try again later.";
      status = 429;
    } else if (/503|UNAVAILABLE|overloaded|high demand/i.test(detail)) {
      error = "The AI is busy right now. Try again in a moment.";
      status = 503;
    } else if (/404|not found|is not supported/i.test(detail)) {
      error = "The AI model names aren't available. Check MODELS in route.ts.";
    } else if (/API key|API_KEY|401|403|PERMISSION_DENIED/i.test(detail)) {
      error = "The AI key was rejected. Check GEMINI_API_KEY in .env.local.";
    }
    return Response.json({ error, detail }, { status });
  }
}