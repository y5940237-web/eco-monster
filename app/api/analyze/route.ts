import { GoogleGenAI, MediaResolution, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gemini-3.8-flash";

export const maxDuration = 30;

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

  refund: `You check photos for a recycling game.
Decide whether the photo shows the refund screen of a drink-container
return machine, and read the refund amount.
Reply with this JSON only:
{"accepted": true or false,
 "amount": refund in dollars as a number (0 if not readable),
 "reason": "friendly, max 10 words"}`,
};

// Try the fast settings first. If this model or library version rejects them, retry with plain settings.
async function askGemini(kind: "litter" | "refund", image: string) {
  const contents = [{ inlineData: { mimeType: "image/jpeg", data: image } }, { text: PROMPTS[kind] }];
  try {
    return await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 1024, // thinking tokens can count here, so keep some room
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        mediaResolution: MediaResolution.MEDIA_RESOLUTION_MEDIUM, // detail to count small items like cigarette butts
      },
    });
  } catch (err) {
    console.warn("Fast Gemini settings failed, retrying with defaults:", err);
    return await ai.models.generateContent({
      model: MODEL,
      contents,
      config: { responseMimeType: "application/json" },
    });
  }
}

// If the main model is overloaded (503), try a backup model instead
const BACKUP_MODEL = "gemini-3.5-flash-lite";

async function askWithBackup(kind: "litter" | "refund", image: string) {
  try {
    return await askGemini(kind, image);
  } catch (err) {
    if (!/503|UNAVAILABLE|overloaded|high demand/i.test(String(err))) throw err;
    console.warn("Main model is busy, trying the backup model");
    return await ai.models.generateContent({
      model: BACKUP_MODEL,
      contents: [{ inlineData: { mimeType: "image/jpeg", data: image } }, { text: PROMPTS[kind] }],
      config: { responseMimeType: "application/json" },
    });
  }
}

export async function POST(req: Request) {
  const { kind, image } = await req.json();

  // Check what the page sent before calling the AI
  if (kind !== "litter" && kind !== "refund") {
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
    const response = await askWithBackup(kind, image);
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
      error = "The AI's free limit was reached. Wait a minute and try again.";
      status = 429;
    } else if (/503|UNAVAILABLE|overloaded|high demand/i.test(detail)) {
      error = "The AI is busy right now. Try again in a moment.";
      status = 503;
    } else if (/404|not found|is not supported/i.test(detail)) {
      error = "The AI model name isn't available. Check MODEL in route.ts.";
    } else if (/API key|API_KEY|401|403|PERMISSION_DENIED/i.test(detail)) {
      error = "The AI key was rejected. Check GEMINI_API_KEY in .env.local.";
    }
    return Response.json({ error, detail }, { status });
  }
}