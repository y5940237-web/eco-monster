"use client";
import { useEffect, useRef, useState } from "react";
import AuthGate from "./AuthGate";
import Hotspots from "./Hotspots";
import HydraStudio from "./HydraStudio";
import { HydraLook, isEggLook } from "./hydraArt";
import BuddyCorner, { BuddyCard } from "./BuddyCorner";
import { BadgeShelf, DailyPanel } from "./EngagePanels";
import { BADGES, QUESTS, XpResult, DailyStatus, buddyBoost, buddyLevel } from "./gameData";
import { Monster, ChooseMonster, monsterName } from "./Monster";
import { ELEMENTS, Element } from "./monsterArt";
import { distanceM } from "./lib/geo";
import { supabase } from "./lib/supabase";

type Stage = { name: string; at: number; note: string };
type LogEntry = { id: number; text: string; points: number };
type Kind = "litter" | "refund" | "steps";
type Guardian = { id: number; element: Element; look: HydraLook | null; golden: boolean; god: boolean; buddyXp: number };

// XP needed to reach each stage
const STAGES: Stage[] = [
  { name: "Egg", at: 0, note: "Waiting to hatch" },
  { name: "Hatch", at: 100, note: "Baby monster" },
  { name: "Evolve", at: 500, note: "Growing strong" },
  { name: "Guardian", at: 1500, note: "Final evolution" },
];

const XP = { litter: 20, refundPerDollar: 100, stepsPer: 1000, stepXp: 10 };
const MAX_MANUAL_STEPS = 30000; // 300 XP, well under the database limit
const STEP_LENGTH_M = 0.75; // average walking step, in metres
const MAX_ACCURACY_M = 50; // ignore GPS readings less precise than this
const MIN_MOVE_M = 5; // ignore tiny movements (GPS wobble while standing still)

// The secret Hydra needs double the XP of a normal monster
const HYDRA_AT = [0, 300, 1200, 3000];
// A golden dragon gets one more stage: the God of Life at 5,000 XP (the extra stage only shows once the dragon is known to be golden)
function stagesFor(el: Element, golden = false): Stage[] {
  if (el !== "hydra") return STAGES;
  const base = STAGES.map((s, i) => ({ ...s, at: HYDRA_AT[i] }));
  return golden ? [...base.slice(0, 3), { ...base[3], note: "Golden form" }, { name: "God", at: 5000, note: "God of Life" }] : base;
}

function stageFor(xp: number, stages: Stage[]): number {
  let i = 0;
  stages.forEach((s, n) => {
    if (xp >= s.at) i = n;
  });
  return i;
}

// Shrink a photo to max 1024px and turn it into base64 text,
// so it uploads quickly and stays under Vercel's upload size limit
async function toSmallJpeg(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}

// A fingerprint of the picture, built to survive a re-take of the same scene.
// The picture is blurred down to 16 x 16 squares, and each square is marked brighter (1) or darker (0) than the average.
async function photoFingerprint(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  // two steps down give a smoother, steadier blur than one big jump
  const mid = document.createElement("canvas");
  mid.width = 64;
  mid.height = 64;
  mid.getContext("2d")?.drawImage(img, 0, 0, 64, 64);
  const small = document.createElement("canvas");
  small.width = 16;
  small.height = 16;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No canvas");
  ctx.drawImage(mid, 0, 0, 16, 16);
  const d = ctx.getImageData(0, 0, 16, 16).data;
  const gray: number[] = [];
  for (let i = 0; i < 256; i++) gray.push(d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114);
  const avg = gray.reduce((a, b) => a + b, 0) / 256;
  let hex = "";
  for (let i = 0; i < 256; i += 4) {
    let n = 0;
    for (let j = 0; j < 4; j++) n = n * 2 + (gray[i + j] > avg ? 1 : 0);
    hex += n.toString(16);
  }
  return hex;
}

// Button that lets the person choose: open the camera or pick a file
function PhotoButton({ label, busy, onFile, cameraOnly = false }: { label: string; busy: boolean; onFile: (f: File) => void; cameraOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [cam, setCam] = useState(false);
  const [msg, setMsg] = useState("");
  const files = useRef<HTMLInputElement>(null);
  const phoneCamera = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  // Show the live camera feed once the video element exists
  useEffect(() => {
    if (cam && video.current && stream.current) video.current.srcObject = stream.current;
  }, [cam]);
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  function picked(input: HTMLInputElement) {
    const f = input.files?.[0];
    input.value = "";
    setOpen(false);
    if (f) onFile(f);
  }

  async function openCamera() {
    setMsg("");
    // Browsers without camera access fall back to the phone camera input
    if (!navigator.mediaDevices?.getUserMedia) return phoneCamera.current?.click();
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      setCam(true);
    } catch {
      setMsg("Camera is blocked or unavailable. Allow camera access in your browser, or choose from files.");
    }
  }

  function closeCamera() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCam(false);
    setOpen(false);
  }

  function snap() {
    const v = video.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      closeCamera();
      onFile(new File([blob], "photo.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.9);
  }

  return (
    <div className="picker">
       <button className="btn" disabled={busy} aria-expanded={open} onClick={() => (cameraOnly ? openCamera() : setOpen((o) => !o))}>
        {busy ? "Checking…" : label}
      </button>
      {cameraOnly && msg && <p className="muted" role="status">{msg}</p>}
        <div className="menu">
          <button className="btn alt" onClick={openCamera}>Open camera</button>
          <button className="btn alt" onClick={() => files.current?.click()}>Choose from files</button>
          {msg && <p className="muted" role="status">{msg}</p>}
        </div>
      {cam && (
        <div className="camera" role="dialog" aria-modal="true" aria-label="Camera">
          <video ref={video} autoPlay playsInline muted />
          <div className="row">
            <button className="btn" onClick={snap}>Capture</button>
            <button className="btn alt" onClick={closeCamera}>Cancel</button>
          </div>
        </div>
      )}
      <input ref={phoneCamera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => picked(e.target)} />
      <input ref={files} type="file" accept="image/*" hidden onChange={(e) => picked(e.target)} />
    </div>
  );
}

function Home({ userId, onSignOut }: { userId: string; onSignOut: () => void }) {
  const [xp, setXp] = useState<number>(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [steps, setSteps] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>(""); // message after the AI checks a photo
  const [element, setElement] = useState<Element | null | undefined>(undefined); // undefined = still loading
  const [startXp, setStartXp] = useState<number>(0); // total XP when the current egg was chosen
  const [guardians, setGuardians] = useState<Guardian[]>([]); // finished monsters
  const [hydraLook, setHydraLook] = useState<HydraLook | null>(null); // the current hydra's design
  const [customizing, setCustomizing] = useState<boolean>(false);
  const [picking, setPicking] = useState<boolean>(false); // choosing the next egg
  const [golden, setGolden] = useState<boolean>(false); // 1 in 100 hydras turn golden, only revealed at the final form
  const [goldenChecked, setGoldenChecked] = useState<boolean>(false);
  const [status, setStatus] = useState<DailyStatus | null>(null); // streak and today's quest progress
  const [badges, setBadges] = useState<string[]>([]);
  const [buddyKind, setBuddyKind] = useState<"current" | "guardian" | null>(null);
  const [buddyGuardianId, setBuddyGuardianId] = useState<number | null>(null);
  const [currentBuddyXp, setCurrentBuddyXp] = useState<number>(0);
  const [buddyOpen, setBuddyOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string>(""); // quest, badge and buddy level-up messages
  const [revealGod, setRevealGod] = useState<boolean>(false); // the full-screen God of Life reveal
  const [reaction, setReaction] = useState<{ text: string; key: number } | null>(null); // the monster's speech bubble

  // GPS walk tracking
  const [tracking, setTracking] = useState<boolean>(false);
  const [sessionM, setSessionM] = useState<number>(0);
  const [geoMsg, setGeoMsg] = useState<string>("");
  const [gpsAcc, setGpsAcc] = useState<number | null>(null); // how precise the latest GPS reading is, in metres
  const watchId = useRef<number | null>(null);
  const lastPoint = useRef<{ lat: number; lng: number; t: number } | null>(null);
  const spareSteps = useRef<number>(0); // steps not yet turned into whole XP
  const sessionXp = useRef<number>(0);
  const sessionSteps = useRef<number>(0);
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);

  // Load XP, monster element and recent activity from Supabase
  useEffect(() => {
    (async () => {
      try {
      const { data: p, error: pErr } = await supabase
        .from("profiles").select("xp, element, monster_start_xp, hydra_look").eq("id", userId).maybeSingle();
      if (pErr) {
        console.error("load profile:", pErr.message, pErr.code);
        setNotice("Couldn't load your progress. Please refresh.");
        return;
      }
      const { data: a, error: aErr } = await supabase
        .from("activity").select("id,label,points")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(8);
      if (aErr) console.error("load activity:", aErr.message, aErr.code);

      setXp(p?.xp ?? 0);
      setStartXp(p?.monster_start_xp ?? 0);
      await reloadCollection();
      const hl = p?.hydra_look;
      setHydraLook(isEggLook(hl) ? hl : null);
      setElement((p?.element as Element | null) ?? null);
      setLog((a ?? []).map((r) => ({ id: r.id, text: r.label, points: r.points })));
      } catch (e) {
        console.error("load game:", e);
        setNotice("Couldn't load your game. Please refresh.");
      }
    })();
  }, [userId]);

  // Guardians, buddy, badges and today's quests
  async function reloadCollection() {
    const { data: p } = await supabase.from("profiles").select("buddy_kind, buddy_guardian_id, current_buddy_xp").eq("id", userId).maybeSingle();
    const { data: g } = await supabase
      .from("guardians").select("id, element, look, golden, god, buddy_xp").eq("user_id", userId).order("completed_at", { ascending: true });
    const { data: b } = await supabase.from("badges").select("badge").eq("user_id", userId);
    const { data: st } = await supabase.rpc("daily_status");
    setBuddyKind((p?.buddy_kind as "current" | "guardian" | null) ?? null);
    setBuddyGuardianId((p?.buddy_guardian_id as number | null) ?? null);
    setCurrentBuddyXp(p?.current_buddy_xp ?? 0);
    setGuardians((g ?? []).map((r) => ({ id: r.id as number, element: r.element as Element, look: (r.look as HydraLook | null) ?? null, golden: !!r.golden, god: !!r.god, buddyXp: r.buddy_xp ?? 0 })));
    setBadges((b ?? []).map((r) => r.badge as string));
    setStatus((st as DailyStatus | null) ?? null);
  }

  // The monster says something and hops
  function react(kind: "happy" | "tap" | "levelup") {
    const lines = {
      happy: ["Yum! Thanks!", "I feel stronger!", "More please!", "You're the best!", "Eco power!"],
      tap: ["Hehe, that tickles!", "Hi there!", "Let's clean something!", "Boop!"],
      levelup: ["Buddy level up!!", "We're getting stronger together!"],
    }[kind];
    setReaction({ text: lines[Math.floor(Math.random() * lines.length)], key: Date.now() });
  }

  // Update everything after the server awards XP. alreadyCounted = XP we already showed (live GPS steps)
  function applyResult(res: XpResult, alreadyCounted = 0) {
    // did this award push a golden dragon over 5,000 XP?
    const before = xp - alreadyCounted - startXp;
    if (element === "hydra" && golden && before < 5000 && before + res.awarded + res.bonus >= 5000) setRevealGod(true);
    setXp((x) => x + res.awarded + res.bonus - alreadyCounted);
    setStatus(res.status);
    if (res.buddy_xp !== null) {
      if (buddyKind === "current") setCurrentBuddyXp(res.buddy_xp);
      else if (buddyKind === "guardian") setGuardians((g) => g.map((x) => (x.id === buddyGuardianId ? { ...x, buddyXp: res.buddy_xp as number } : x)));
    }
    if (res.new_badges.length) setBadges((b) => [...b, ...res.new_badges.filter((id) => !b.includes(id))]);
    const bits: string[] = [];
    if (res.leveled_up && res.buddy_level) bits.push(`Buddy level ${res.buddy_level}! Now ×${buddyBoost(res.buddy_level).toFixed(1)} XP`);
    res.new_quests.forEach((id) => {
      const q = QUESTS.find((x) => x.id === id);
      bits.push(q ? `Quest done: ${q.label} (+${q.reward} XP)` : "Daily bonus! All quests done");
    });
    res.new_badges.forEach((id) => {
      const bd = BADGES.find((x) => x.id === id);
      if (bd) bits.push(`New badge: ${bd.icon} ${bd.name}`);
    });
    if (bits.length) setToast(bits.join(" · "));
    react(res.leveled_up ? "levelup" : "happy");
  }

  // Save to Supabase first, then update the screen
  async function earn(points: number, text: string, kind: string, qty: number, photo?: string) {
    if (points < 1) return;
    const { data, error } = await supabase.rpc("add_xp", { p_points: points, p_label: text, p_kind: kind, p_qty: qty, p_photo: photo ?? null });
    if (error?.message?.includes("Duplicate photo")) {
      setNotice("🚫 You've already used this photo. Take a new one!");
      return;
    }
    if (error || !data) {
      console.error("add_xp:", error?.message, error?.code);
      setNotice("Couldn't save your XP. Please try again.");
      return;
    }
    const res = data as XpResult;
    setLog((l) => [{ text, points: res.awarded, id: Date.now() }, ...l].slice(0, 8));
    applyResult(res);
  }

  async function pickBuddy(kind: "current" | "guardian", guardianId: number | null): Promise<boolean> {
    const { error } = await supabase.rpc("set_buddy", { p_kind: kind, p_guardian_id: guardianId });
    if (error) {
      console.error("set_buddy:", error.message);
      return false;
    }
    setBuddyKind(kind);
    setBuddyGuardianId(guardianId);
    reloadCollection(); // refreshes badges too
    return true;
  }

  async function pickElement(el: Element): Promise<boolean> {
    const { data, error } = await supabase.rpc("choose_element", { p_element: el });
    if (error) {
      console.error("choose_element:", error.message);
      return false;
    }
    setElement(data as Element);
    return true;
  }

  // After the final form: save the finished monster and start a new egg
  async function hatchNew(el: Element): Promise<boolean> {
    const { data, error } = await supabase.rpc("hatch_new_egg", { p_element: el });
    if (error) {
      console.error("hatch_new_egg:", error.message);
      return false;
    }
    setStartXp(data as number);
    setHydraLook(null);
    setGolden(false);
    setGoldenChecked(false);
    setElement(el);
    setPicking(false);
    await reloadCollection(); // the finished monster (and your buddy) moves into the hall
    return true;
  }

  async function saveLook(look: HydraLook): Promise<boolean> {
    const { error } = await supabase.rpc("save_hydra_look", { p_look: look });
    if (error) {
      console.error("save_hydra_look:", error.message);
      return false;
    }
    setHydraLook(look);
    setCustomizing(false);
    return true;
  }

  async function analyse(kind: Kind, file: File) {
    setBusy(true);
    setNotice("");
    try {
      // Same photo as before? Stop here, before the AI is called, so it costs no AI credit.
      // (Not for steps screenshots: the same screen with a bigger number is allowed. Steps are counted another way.)
      let fingerprint = "";
      if (kind !== "steps") {
        fingerprint = await photoFingerprint(file);
        const { data: dup } = await supabase.rpc("is_duplicate_photo", { p_photo: fingerprint, p_kind: kind });
        if (dup) {
          setNotice("🚫 You've already used this photo. Take a new one!");
          return;
        }
      }
      const image = await toSmallJpeg(file);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, image, today: new Date().toLocaleDateString("en-CA") }), // en-CA gives 2026-12-21
      });
      const data = await res.json();
      if (!res.ok) {
        console.warn("analyze failed:", data.detail ?? data.error);
        setNotice(data.error ?? "Couldn't check the photo. Please try again.");
        return;
      }

      // The AI said no, so no XP
      if (!data.accepted) {
        setNotice(`🚫 Not accepted: ${data.reason}`);
        return;
      }

      if (kind === "steps") {
        // Only today's screenshot counts, and only steps that were not counted yet today (GPS and typed steps included)
        if (!data.is_today) {
          setNotice("🚫 That screenshot isn't from today. Open today's steps and try again.");
          return;
        }
        const reported = Math.min(Math.max(Math.round(Number(data.steps)) || 0, 0), 60000);
        if (reported < 1) {
          setNotice("🚫 I couldn't read your steps. Try a clearer screenshot.");
          return;
        }
        const { data: sync, error: syncErr } = await supabase.rpc("sync_steps", { p_steps: reported });
        if (syncErr || !sync) {
          console.error("sync_steps:", syncErr?.message);
          setNotice("Couldn't save your steps. Please try again.");
          return;
        }
        if (!sync.awarded) {
          setNotice(`You already have ${Number(sync.counted).toLocaleString()} of today's steps counted. Walk 1,000 more, then sync again.`);
          return;
        }
        const res = sync.result as XpResult;
        setLog((l) => [{ text: `Synced ${Number(sync.used).toLocaleString()} steps from Health`, points: res.awarded, id: Date.now() }, ...l].slice(0, 8));
        applyResult(res);
        setNotice(`✅ Synced ${Number(sync.used).toLocaleString()} new steps from Health.`);
        return;
      }
      if (kind === "litter") {
        // The AI lists each kind of litter with a count, e.g. 1× plastic bottle, 3× cigarette butt
        const items: { type: string; count: number }[] = (Array.isArray(data.items) ? data.items : [])
          .map((i: { type?: unknown; count?: unknown }) => ({
            type: String(i.type ?? "litter").slice(0, 30),
            count: Math.min(Math.max(Math.round(Number(i.count)) || 0, 0), 20),
          }))
          .filter((i: { count: number }) => i.count > 0);
        const total = Math.min(items.reduce((n, i) => n + i.count, 0), 10); // at most 10 items per photo, stops cheating
        if (total < 1) {
          setNotice("🚫 Not accepted: I couldn't spot any litter.");
          return;
        }
        const summary = items.map((i) => `${i.count}× ${i.type}`).join(", ");
        await earn(total * XP.litter, `Spotted ${summary}`.slice(0, 100), "litter", total, fingerprint);
        setNotice(`✅ Found ${summary}. ${data.reason ?? ""}`);
      }
      if (kind === "refund") {
        const amount = Math.min(Math.max(Number(data.amount) || 0, 0), 20); // cap unrealistic amounts
        await earn(Math.round(amount * XP.refundPerDollar), `Recycled, refund $${amount.toFixed(2)}`, "refund", 1, fingerprint);
        setNotice(`✅ ${data.reason}`);
      }
    } catch (err) {
      console.error(err);
      setNotice("Couldn't check the photo. Please try again.");
    } finally {
      setBusy(false); // always runs, so the button never stays stuck on "Checking…"
    }
  }

  function addSteps() {
    const n = parseInt(steps, 10);
    if (!n || n < 0) return;
    if (n > MAX_MANUAL_STEPS) {
      setNotice(`Please enter ${MAX_MANUAL_STEPS.toLocaleString()} steps or fewer at a time.`);
      return;
    }
    const gained = Math.floor(n / XP.stepsPer) * XP.stepXp;
    if (gained < 1) {
      setNotice(`Walk at least ${XP.stepsPer.toLocaleString()} steps to earn XP.`);
      return;
    }
    setNotice("");
    earn(gained, `Walked ${n.toLocaleString()} steps`, "walk", n);
    setSteps("");
  }

  function onPosition(pos: GeolocationPosition) {
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;
    const t = pos.timestamp;
    setGpsAcc(Math.round(accuracy));
    if (accuracy > MAX_ACCURACY_M) return; // weak GPS signal, ignore
    setGeoMsg("");
    const prev = lastPoint.current;
    if (!prev) {
      lastPoint.current = { lat, lng, t };
      return;
    }
    const d = distanceM(prev, { lat, lng });
    if (d < Math.max(MIN_MOVE_M, accuracy * 0.4)) return; // GPS jitter while standing still
    const seconds = (t - prev.t) / 1000;
    lastPoint.current = { lat, lng, t };
    if (seconds <= 0 || d / seconds > 3.5) return; // too fast to be walking (bus, car)

    const walked = d / STEP_LENGTH_M;
    setSessionM((m) => m + d);
    sessionSteps.current += walked;
    spareSteps.current += walked;
    const stepsPerXp = XP.stepsPer / XP.stepXp; // 100 steps = 1 XP
    const gained = Math.floor(spareSteps.current / stepsPerXp);
    if (gained > 0) {
      spareSteps.current -= gained * stepsPerXp;
      sessionXp.current += gained;
      setXp((x) => x + gained); // shown live, saved to Supabase when tracking stops
    }
  }

  function onGeoError(err: GeolocationPositionError) {
    if (err.code === err.PERMISSION_DENIED) {
      setGeoMsg("Location is blocked. Allow location access in your browser settings and try again.");
      stopTracking();
    } else {
      // a slow or lost signal is not fatal, so keep watching
      setGeoMsg("Waiting for a GPS signal. Go outside or check that location is on.");
    }
  }

  async function startTracking() {
    if (!("geolocation" in navigator)) {
      setGeoMsg("This browser can't share your location.");
      return;
    }
    setGeoMsg("");
    setGpsAcc(null);
    setSessionM(0);
    lastPoint.current = null;
    spareSteps.current = 0;
    sessionXp.current = 0;
    sessionSteps.current = 0;
    watchId.current = navigator.geolocation.watchPosition(onPosition, onGeoError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20000,
    });
    setTracking(true);
    try {
      // keep the screen on, because tracking pauses when the phone sleeps
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      wakeLock.current = await (navigator as any).wakeLock?.request("screen");
    } catch {}
  }

  function stopTracking() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wakeLock.current?.release().catch(() => {});
    wakeLock.current = null;
    setTracking(false);

    const gainedXp = sessionXp.current;
    if (gainedXp > 0) {
      const walkedSteps = Math.round(sessionSteps.current);
      const text = `Walked ${walkedSteps.toLocaleString()} steps (GPS)`;
      supabase.rpc("add_xp", { p_points: gainedXp, p_label: text, p_kind: "walk", p_qty: walkedSteps }).then(({ data, error }) => {
        if (error || !data) {
          console.error("add_xp:", error?.message, error?.code);
          return;
        }
        const res = data as XpResult;
        setLog((l) => [{ text, points: res.awarded, id: Date.now() }, ...l].slice(0, 8));
        applyResult(res, gainedXp); // the base XP was already shown live while walking
      });
    }
    sessionXp.current = 0;
  }

  useEffect(() => () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  const progress = Math.max(0, xp - startXp); // XP on the current monster
  const stages = stagesFor(element ?? "fire", golden);
  const stage = stageFor(progress, stages);
  const next: Stage | undefined = stages[stage + 1];
  const pct = next ? ((progress - stages[stage].at) / (next.at - stages[stage].at)) * 100 : 100;

  // The server only tells us if the hydra is golden once it has reached its final form
  useEffect(() => {
    if (element !== "hydra" || stage !== 3 || goldenChecked) return;
    supabase.rpc("reveal_golden").then(({ data, error }) => {
      if (error) {
        console.error("reveal_golden:", error.message);
        return;
      }
      if (data?.ready) {
        setGolden(!!data.golden);
        setGoldenChecked(true);
      }
    });
  }, [element, stage, xp, goldenChecked]);

  // Messages fade away by themselves
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!reaction) return;
    const t = setTimeout(() => setReaction(null), 3200);
    return () => clearTimeout(t);
  }, [reaction]);

  // Buddy numbers
  const buddyXp = buddyKind === "current" ? currentBuddyXp : buddyKind === "guardian" ? (guardians.find((g) => g.id === buddyGuardianId)?.buddyXp ?? 0) : 0;
  const bLevel = buddyKind ? buddyLevel(buddyXp) : 0;
  const boost = buddyKind ? buddyBoost(bLevel) : 1;

  // Still loading, or the player has not picked an element yet
  if (element === undefined) return <p className="muted auth-loading">{notice || "Loading…"}</p>;
  if (element === null) return <ChooseMonster onPick={pickElement} />;
  if (element === "hydra" && (hydraLook === null || customizing))
    return <HydraStudio initial={hydraLook} onSave={saveLook} onCancel={hydraLook ? () => setCustomizing(false) : undefined} />;
  if (buddyOpen)
    return (
      <BuddyCorner
        candidates={[
          { key: "current", kind: "current", guardianId: null, element, look: hydraLook, golden, stage, buddyXp: currentBuddyXp },
          ...guardians.map((g) => ({ key: `g${g.id}`, kind: "guardian" as const, guardianId: g.id, element: g.element, look: g.look, golden: g.golden, stage: g.god ? 4 : 3, buddyXp: g.buddyXp })),
        ]}
        activeKey={buddyKind === "current" ? "current" : buddyKind === "guardian" ? `g${buddyGuardianId}` : null}
        onPick={pickBuddy}
        onBack={() => setBuddyOpen(false)}
      />
    );
  if (picking)
    return (
      <ChooseMonster
        heading="Choose your next egg"
        intro="Your Guardian is safe in the hall. Pick the element of your next monster."
        guardians={[...guardians, { element, look: hydraLook, golden, god: stage === 4 }]}
        onPick={hatchNew}
        onCancel={() => setPicking(false)}
      />
    );

  const hasGod = stage === 4 || guardians.some((g) => g.god); // a God of Life gives a permanent +10% XP and a flower background
  const sleepy = status !== null && !status.active_today; // nothing earned yet today
  const buddyView = buddyKind === "current"
    ? { element, look: hydraLook, golden, stage }
    : buddyKind === "guardian"
      ? (() => {
          const g = guardians.find((x) => x.id === buddyGuardianId);
          return g ? { element: g.element, look: g.look, golden: g.golden, stage: g.god ? 4 : 3 } : null;
        })()
      : null;

  return (
    <main className={`wrap ${hasGod ? "divine" : ""}`}>
      {revealGod && (
        <div className="god-reveal" role="dialog" aria-label="God of Life" onClick={() => setRevealGod(false)}>
          <h2>✨ God of Life ✨</h2>
          <Monster element="hydra" stage={4} look={hydraLook} golden size={190} />
          <p>{monsterName("hydra", 4, hydraLook, true)}</p>
          <small>Tap to continue</small>
        </div>
      )}
      {toast && <div className="toast" role="status" onClick={() => setToast("")}>{toast}</div>}
      <header>
        <h1>Eco Monster</h1>
        <p>Clean · Recycle · Walk · Grow</p>
        {status && <p className="streak">🔥 {status.streak}-day streak</p>}
      </header>

      <section className="monster" aria-live="polite">
        <div className="face-wrap">
          {reaction ? (
            <div className="bubble" key={`b${reaction.key}`}>{reaction.text}</div>
          ) : (
            sleepy && <div className="bubble zzz">Zzz… I'm hungry for some eco-actions!</div>
          )}
          <div className={`face-btn ${reaction ? "hop" : ""}`} key={`f${reaction?.key ?? 0}`} role="button" tabIndex={0} aria-label="Pet your monster"
            onClick={() => react("tap")} onKeyDown={(e) => e.key === "Enter" && react("tap")}>
            <div className={`face ${sleepy ? "sleepy" : ""}`}><Monster element={element} stage={stage} look={hydraLook} golden={golden} size={190} /></div>
          </div>
        </div>
        <h2>{monsterName(element, stage, hydraLook, golden)}</h2>
        <p className="muted">{stages[stage].note}</p>
        <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <p className="xp">
          {progress} XP{next ? ` · ${next.at - progress} XP to the next evolution` : " · Fully grown"}{boost > 1 && ` · ×${boost.toFixed(1)} buddy boost`}{hasGod && " · ×1.1 divine bonus"}
        </p>
        <ol className="path">
          {stages.map((s, i) => (
            <li key={s.name} className={i <= stage ? "on" : ""}>
              {i <= stage ? (
                <Monster element={element} stage={i} look={hydraLook} golden={golden} size={44} />
              ) : (
                <span className="mystery" aria-label="Not discovered yet">?</span>
              )}
              <span>{i <= stage ? s.name : "???"}</span>
            </li>
          ))}
        </ol>
        {element === "hydra" && stage === 0 && <button className="link" onClick={() => setCustomizing(true)}>Customize your egg</button>}
      </section>

      {stage >= 3 && (
        <section className="grown">
          <h3>{stage === 4 ? "👑 The God of Life has awakened!" : golden ? "✨ A golden dragon hatched!" : "Fully grown!"}</h3>
          <p>
            {stage === 4
              ? `Your ${monsterName(element, 4, hydraLook, golden)} is the highest form there is. Ready for a new adventure?`
              : golden
                ? `Something divine is hiding inside. Keep growing to 5,000 XP (${Math.max(0, 5000 - progress).toLocaleString()} to go) to reveal it, or hatch a new egg now.`
                : `Your ${monsterName(element, 3, hydraLook, golden)} is a Guardian now. Ready for a new adventure?`}
          </p>
          <button
            className="btn"
            onClick={() => {
              if (golden && stage === 3 && !window.confirm("Hatch a new egg now? Your golden dragon will stay in its golden form and will never become the God of Life.")) return;
              setPicking(true);
            }}
          >
            Hatch a new egg
          </button>
        </section>
      )}

      {notice && <p className="muted notice" role="status">{notice}</p>}

      <section className="actions">
        <article>
          <h3>Spot litter</h3>
          <p>Photograph litter you spot. The AI checks it and gives XP.</p>
                   <PhotoButton label="Take photo" busy={busy} cameraOnly onFile={(f) => analyse("litter", f)} />
        </article>

        <article>
          <h3>Recycle for bonus XP</h3>
          <p>Photograph the refund on the machine screen.</p>
          <PhotoButton label="Take refund photo" busy={busy} cameraOnly onFile={(f) => analyse("refund", f)} />
        </article>

        <article>
          <h3>Walk more</h3>
          <p>{XP.stepXp} XP for every {XP.stepsPer.toLocaleString()} steps.</p>
          {tracking ? (
            <>
              <p className="live" role="status">
                {Math.round(sessionM / STEP_LENGTH_M).toLocaleString()} steps · {(sessionM / 1000).toFixed(2)} km
              </p>
              <p className="muted small" role="status">
                {gpsAcc === null
                  ? "Waiting for the first GPS reading…"
                  : gpsAcc > MAX_ACCURACY_M
                    ? `Weak GPS (±${gpsAcc} m). Go outside, away from tall buildings.`
                    : `GPS signal good (±${gpsAcc} m)`}
              </p>
              <p className="muted small">Keep this screen on while you walk.</p>
              <button className="btn" onClick={stopTracking}>Stop tracking</button>
            </>
          ) : (
            <button className="btn" onClick={startTracking}>Track my walk</button>
          )}
          {geoMsg && <p className="muted" role="status">{geoMsg}</p>}
          <p className="muted small">Or screenshot today's steps in your Health app and upload it:</p>
          <PhotoButton label="Sync steps from Health" busy={busy} onFile={(f) => analyse("steps", f)} />
          <details>
            <summary>Enter steps manually</summary>
            <div className="row">
              <input type="number" min="0" max={MAX_MANUAL_STEPS} inputMode="numeric" placeholder="e.g. 5000"
                value={steps} onChange={(e) => setSteps(e.target.value)} aria-label="Steps walked" />
              <button className="btn" onClick={addSteps}>Add steps</button>
            </div>
          </details>
        </article>
      </section>

      <DailyPanel status={status} />

      <BuddyCard buddy={buddyView} level={bLevel} boost={boost} onOpen={() => setBuddyOpen(true)} />

      <Hotspots />

      {guardians.length > 0 && (
        <section className="hall">
          <h3>Guardian hall</h3>
          <div className="hall-row">
            {guardians.map((g, i) => (
              <div key={i} className={g.god ? "god-frame" : g.element === "hydra" || g.golden ? "gold" : ""}>
                <Monster element={g.element} stage={g.god ? 4 : 3} look={g.look} golden={g.golden} size={84} />
                <small>{monsterName(g.element, g.god ? 4 : 3, g.look, g.golden)}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <BadgeShelf earned={badges} />

      <section className="history">
        <h3>Recent activity</h3>
        {log.length === 0 ? (
          <p className="muted">Nothing yet. Do one action to start hatching your egg.</p>
        ) : (
          <ul>
            {log.map((e) => (
              <li key={e.id}><span>{e.text}</span><b>+{e.points} XP</b></li>
            ))}
          </ul>
        )}
        <button className="link" onClick={onSignOut}>Sign out</button>
      </section>
    </main>
  );
}

// Shows the login screen first, then the game
export default function Page() {
  return (
    <AuthGate>
      {(user, signOut) => <Home userId={user.id} onSignOut={signOut} />}
    </AuthGate>
  );
}