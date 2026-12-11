// The secret Elemental Hydra. It is built from separate parts, so any combination works:
// 4 bodies x 4 heads x 4 legs x 4 arms x 4 wings, plus colours.
// Every part is drawn on the same 200 x 200 canvas, so they always line up.

// The player designs the EGG. The dragon that hatches is worked out from the egg in a hidden way,
// so nobody can tell how it will look until it evolves.
export type EggLook = {
  shell: number; crown: number; base: number; gem: number; // 0 to 3 each
  color1: number; color2: number; // 0 to 7 (see PALETTES)
};
export type HydraLook = EggLook;
export const DEFAULT_LOOK: EggLook = { shell: 0, crown: 0, base: 0, gem: 0, color1: 5, color2: 7 };

export const PART_NAMES = {
  shell: ["Stripes", "Scales", "Swirls", "Stars"],
  crown: ["Spikes", "Flames", "Horns", "Halo"],
  base: ["Ring", "Claws", "Roots", "Crystals"],
  gem: ["Diamond", "Orb", "Star", "Eye"],
};
export type PartKey = keyof typeof PART_NAMES;
export const PART_LABELS: Record<PartKey, string> = { shell: "Shell pattern", crown: "Crown", base: "Base", gem: "Gem" };

type Dna = { body: number; head: number; legs: number; arms: number; wings: number; bodyColor: number; wingColor: number };

type Pal = { name: string; main: string; dark: string; light: string };
export const PALETTES: Pal[] = [
  { name: "Ember", main: "#d9534f", dark: "#8a1f1b", light: "#f3a29f" },
  { name: "Ocean", main: "#2a7fdc", dark: "#0b3d91", light: "#9bd0ff" },
  { name: "Storm", main: "#f2b61c", dark: "#8a6200", light: "#ffe27a" },
  { name: "Forest", main: "#3fae49", dark: "#1b5e2a", light: "#a6e8a0" },
  { name: "Shadow", main: "#5b5f73", dark: "#23252f", light: "#a9adc2" },
  { name: "Royal", main: "#7b4fd6", dark: "#3b1f85", light: "#c6a8ff" },
  { name: "Rose", main: "#e86aa6", dark: "#9c2a64", light: "#ffb6d6" },
  { name: "Pearl", main: "#e7e3d8", dark: "#8c8576", light: "#ffffff" },
];

// The four heads always wear the four element colours
const ELEM = {
  fire: { main: "#d62828", dark: "#7a0d0d", light: "#ffd23f" },
  water: { main: "#2a7fdc", dark: "#0b3d91", light: "#9bd0ff" },
  electric: { main: "#ffc928", dark: "#8a6200", light: "#fff3a0" },
  grass: { main: "#3fae49", dark: "#1b5e2a", light: "#a6e8a0" },
};
type ElemKey = keyof typeof ELEM;

const K = "#161616";
const sk = (c: string, w = 3) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const mir = (s: string) => `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;
const pick = (n: number, len: number) => (Number.isInteger(n) && n >= 0 && n < len ? n : 0);

// ---------- wings (left side drawn, right side mirrored; shoulder at 84,110) ----------
function wing(k: number, p: Pal): string {
  const s = sk(p.dark);
  if (k === 0)
    return `<path d="M84 112L26 98Q40 92 38 80L22 62Q42 62 46 50L44 32Q64 42 70 62L84 100Z" fill="${p.main}" ${s}/>` +
      `<path d="M84 108L44 36M84 108L24 64M84 108L28 96" fill="none" stroke="${p.dark}" stroke-width="2.5" stroke-linecap="round"/>`;
  if (k === 1)
    return [-80, -58, -36, -14, 8].map((a, i) => `<g transform="translate(84 110) rotate(${a})"><ellipse cx="-34" cy="0" rx="36" ry="9" fill="${i % 2 ? p.light : p.main}" ${sk(p.dark, 2)}/></g>`).join("");
  if (k === 2)
    return `<path d="M84 108C62 84 40 52 20 58C24 82 52 104 84 112Z" fill="${p.light}" fill-opacity=".75" ${s}/>` +
      `<path d="M84 114C64 114 40 124 34 144C60 146 80 132 84 114Z" fill="${p.light}" fill-opacity=".75" ${s}/>` +
      `<path d="M84 110L26 62M84 112L38 140" fill="none" stroke="${p.dark}" stroke-width="2"/>`;
  return `<path d="M84 110L22 62Q8 92 26 128Q44 120 84 110Z" fill="${p.main}" ${s}/>` +
    `<path d="M84 110L22 64M84 110L12 92M84 110L20 114M84 110L28 126" fill="none" stroke="${p.dark}" stroke-width="2"/>`;
}

// ---------- legs (left side drawn, right side mirrored; hip at 76,150) ----------
function legs(k: number, p: Pal): string {
  const s = sk(p.dark);
  if (k === 0) return `<path d="M62 146C56 160 56 172 62 178H92V146Z" fill="${p.main}" ${s}/><ellipse cx="76" cy="179" rx="19" ry="7" fill="${p.dark}" ${s}/>`;
  if (k === 1)
    return `<path d="M66 144L56 164L70 170L62 180H90L84 172L88 144Z" fill="${p.main}" ${s}/>` +
      `<path d="M62 180L52 183L62 173ZM74 180L68 185L77 173Z" fill="${p.light}" ${sk(p.dark, 1.5)}/>`;
  if (k === 2)
    return `<path d="M58 142H96V174Q96 182 88 182H66Q58 182 58 174Z" fill="${p.main}" ${s}/><ellipse cx="77" cy="158" rx="14" ry="8" fill="${p.dark}"/>` +
      `<path d="M64 182L66 176L70 182ZM75 182L77 176L81 182ZM86 182L88 176L92 182Z" fill="${p.light}"/>`;
  return `<path d="M66 144H88L84 168H70Z" fill="${p.main}" ${s}/><path d="M52 180Q60 164 77 168Q94 164 102 180Z" fill="${p.dark}" ${s}/>` +
    `<path d="M62 180L66 170M77 180V170M92 180L88 170" stroke="${p.light}" stroke-width="2" fill="none"/>`;
}

// ---------- arms (left side drawn, right side mirrored; shoulder at 66,112) ----------
function arms(k: number, p: Pal): string {
  const s = sk(p.dark);
  if (k === 0)
    return `<path d="M70 108C54 110 42 122 44 138C50 134 54 136 56 142C60 136 64 136 68 140C66 130 70 120 74 118Z" fill="${p.main}" ${s}/>` +
      `<path d="M44 138L40 148L50 142ZM56 142L54 152L62 144Z" fill="${p.light}" ${sk(p.dark, 1.5)}/>`;
  if (k === 1)
    return `<path d="M68 112C46 118 34 138 40 158" fill="none" stroke="${p.dark}" stroke-width="14" stroke-linecap="round"/>` +
      `<path d="M68 112C46 118 34 138 40 158" fill="none" stroke="${p.main}" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M40 158L32 168M40 158L40 170M40 158L48 168" stroke="${p.dark}" stroke-width="3.5" stroke-linecap="round"/>`;
  if (k === 2)
    return `<path d="M70 108C48 112 32 130 38 150C54 146 68 134 74 120Z" fill="${p.main}" ${s}/>` +
      `<path d="M66 114L42 138M68 120L48 146M70 126L56 148" stroke="${p.dark}" stroke-width="2" fill="none"/>`;
  return `<path d="M68 110C56 116 52 128 54 138" fill="none" stroke="${p.dark}" stroke-width="15" stroke-linecap="round"/>` +
    `<path d="M68 110C56 116 52 128 54 138" fill="none" stroke="${p.main}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="54" cy="144" r="11" fill="${p.main}" ${s}/><path d="M44 140L36 138L44 148ZM48 132L42 124L54 130Z" fill="${p.light}" ${sk(p.dark, 1.5)}/>`;
}

// ---------- bodies: each body type has a different shape at every stage ----------
type Spec = { w: number; top: number; bottom: number };
// [stage 1, 2, 3]: half-width, top and bottom of the torso (before it is lifted)
const SPECS: Spec[][] = [
  [{ w: 48, top: 92, bottom: 168 }, { w: 44, top: 86, bottom: 170 }, { w: 52, top: 80, bottom: 174 }], // Round: soft ball, tall oval, barrel chest
  [{ w: 56, top: 106, bottom: 162 }, { w: 52, top: 98, bottom: 166 }, { w: 54, top: 90, bottom: 172 }], // Long: serpent, lean drake, grand wyrm
  [{ w: 46, top: 100, bottom: 166 }, { w: 50, top: 92, bottom: 170 }, { w: 54, top: 84, bottom: 174 }], // Armored: pebble, plated, crystal fortress
  [{ w: 48, top: 96, bottom: 172 }, { w: 52, top: 88, bottom: 174 }, { w: 56, top: 80, bottom: 176 }], // Spiky: thorny, razor, calamity
];
const LIFT = [0, 8, 16]; // posture: the body stands up taller at each stage

const inside = (k: number, st: number, x: number, y: number) => {
  const { w, top, bottom } = SPECS[k][st - 1];
  if (k < 2) return ((x - 100) / (w - 8)) ** 2 + ((y - (top + bottom) / 2) / ((bottom - top) / 2 - 8)) ** 2 < 1;
  return Math.abs(x - 100) < w - 8 && y > top + 10 && y < bottom - 10;
};

function torso(k: number, st: number, p: Pal): string {
  const { w, top, bottom } = SPECS[k][st - 1], s = sk(p.dark);
  if (k < 2) return `<ellipse cx="100" cy="${(top + bottom) / 2}" rx="${w}" ry="${(bottom - top) / 2}" fill="${p.main}" ${s}/>`;
  if (k === 2) {
    const c = st === 3 ? 16 : 10;
    return `<path d="M${100 - w + c} ${top}H${100 + w - c}L${100 + w} ${top + c}V${bottom - c}L${100 + w - c} ${bottom}H${100 - w + c}L${100 - w} ${bottom - c}V${top + c}Z" fill="${p.main}" ${s}/>`;
  }
  return `<path d="M${100 - w} ${top + 24}Q${100 - w * 0.6} ${top} 100 ${top}Q${100 + w * 0.6} ${top} ${100 + w} ${top + 24}L${100 + w - 6} ${bottom - 12}Q${100 + w * 0.6} ${bottom} 100 ${bottom}Q${100 - w * 0.6} ${bottom} ${100 - w + 6} ${bottom - 12}Z" fill="${p.main}" ${s}/>`;
}

function tail(k: number, st: number, p: Pal): string {
  const s = sk(p.dark);
  if (st === 1) return `<path d="M140 146C160 146 172 154 170 168C162 160 152 160 140 160Z" fill="${p.main}" ${s}/>`;
  if (st === 2)
    return `<path d="M140 140C170 140 186 156 182 176C170 164 158 160 140 158Z" fill="${p.main}" ${s}/>` +
      `<path d="M150 140L154 126L160 140ZM162 146L171 134L173 150ZM172 158L184 150L182 168Z" fill="${p.dark}"/>`;
  const tip = k === 1
    ? `<path d="M186 172L199 154L199 188ZM178 176L190 190L172 190Z" fill="${p.light}" ${sk(p.dark, 1.5)}/>` // fan
    : `<path d="M184 168L198 146L198 184Z" fill="${p.light}" ${sk(p.dark, 2)}/>`; // blade
  return `<path d="M140 132C176 128 196 148 190 176C178 160 160 156 140 160Z" fill="${p.main}" ${s}/>` + tip +
    `<path d="M150 134L156 118L164 134ZM166 138L176 124L178 142Z" fill="${p.dark}"/>`;
}

const crystal = (x: number, y: number, c: string, p: Pal) =>
  `<path d="M${x} ${y - 16}L${x + 8} ${y - 4}L${x + 5} ${y + 8}L${x - 5} ${y + 8}L${x - 8} ${y - 4}Z" fill="${c}" ${sk(p.dark, 1.5)}/><path d="M${x} ${y - 16}L${x - 2} ${y + 8}" stroke="#fff" stroke-width="1.5" opacity=".7"/>`;
const mane = (p: Pal) => {
  const m = `<path d="M72 104C48 96 38 74 46 54C60 70 76 82 92 92ZM64 118C38 116 26 98 30 80C46 92 62 100 78 106Z" fill="${p.light}" ${sk(p.dark, 2)}/>`;
  return m + mir(m);
};

// What the body gains at each stage: stage 2 = armour plates, stage 3 = crystal armour, cracks, gems and a mane
function bodyOverlay(k: number, st: number, p: Pal): string {
  const { w, top, bottom } = SPECS[k][st - 1];
  let o = `<ellipse cx="100" cy="${bottom - 24}" rx="${w * 0.55}" ry="${(bottom - top) * 0.26}" fill="${p.light}"/>`;
  if (st === 1) return o;
  if (k === 0) {
    let row = 0; // Round: overlapping scales
    for (let y = top + 16; y < bottom - 12; y += 14, row++)
      for (let x = 100 - w + (row % 2 ? 14 : 22); x < 100 + w - 8; x += 16)
        if (inside(k, st, x, y)) o += `<path d="M${x - 8} ${y}q8 9 16 0" fill="none" stroke="${p.dark}" stroke-width="2.2" stroke-linecap="round"/>`;
  } else if (k === 1) {
    for (const f of [-0.7, -0.4, -0.1, 0.2, 0.5, 0.8]) { // Long: ringed segments like a wyrm
      const x = 100 + f * w;
      o += `<path d="M${x} ${top + 10}Q${x + 7} ${(top + bottom) / 2} ${x} ${bottom - 10}" fill="none" stroke="${p.dark}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
  } else if (k === 2) {
    for (let y = top + 18; y < bottom - 8; y += 16) // Armored: riveted plate bands
      o += `<path d="M${100 - w + 6} ${y}H${100 + w - 6}" stroke="${p.dark}" stroke-width="3"/>` + [-0.6, -0.2, 0.2, 0.6].map((f) => `<circle cx="${100 + f * w}" cy="${y + 8}" r="1.8" fill="${p.light}"/>`).join("");
  } else {
    for (let y = top + 30; y < bottom - 10; y += 18) // Spiky: thorns down both sides and along the back
      o += `<path d="M${100 - w + 2} ${y}L${100 - w - 10} ${y - 6}L${100 - w + 2} ${y - 12}ZM${100 + w - 2} ${y}L${100 + w + 10} ${y - 6}L${100 + w - 2} ${y - 12}Z" fill="${p.dark}"/>`;
    for (const f of [-0.5, -0.2, 0.2, 0.5]) o += `<path d="M${100 + f * w - 6} ${top + 8}L${100 + f * w} ${top - 8}L${100 + f * w + 6} ${top + 8}Z" fill="${p.dark}"/>`;
  }
  const sh = top + 20;
  o += `<ellipse cx="${100 - w + 4}" cy="${sh}" rx="14" ry="10" fill="${p.dark}" ${sk(p.light, 1.5)}/><ellipse cx="${100 + w - 4}" cy="${sh}" rx="14" ry="10" fill="${p.dark}" ${sk(p.light, 1.5)}/>` +
    `<path d="M${100 - w - 4} ${sh - 4}L${100 - w - 10} ${sh - 20}L${100 - w + 8} ${sh - 8}ZM${100 + w + 4} ${sh - 4}L${100 + w + 10} ${sh - 20}L${100 + w - 8} ${sh - 8}Z" fill="${p.light}" ${sk(p.dark, 1.5)}/>`;
  if (st === 3) {
    const gem = (gx: number, c: string) => `<path d="M${gx} ${bottom - 41}L${gx + 5} ${bottom - 34}L${gx} ${bottom - 27}L${gx - 5} ${bottom - 34}Z" fill="${c}" ${sk(K, 1.2)}/>`;
    o += crystal(100 - w * 0.78, top + 26, "#ff8a00", p) + crystal(100 - w * 0.45, top + 12, "#7cc4ff", p) +
      crystal(100 + w * 0.45, top + 12, "#fff3a0", p) + crystal(100 + w * 0.78, top + 26, "#6ddb6f", p) +
      `<path d="M${100 - w * 0.3} ${top + 30}L${100 - w * 0.2} ${top + 44}L${100 - w * 0.34} ${top + 54}L${100 - w * 0.22} ${top + 70}M${100 + w * 0.32} ${top + 34}L${100 + w * 0.22} ${top + 50}L${100 + w * 0.36} ${top + 60}" fill="none" stroke="${p.light}" stroke-width="2.6" stroke-linecap="round"/>` +
      gem(80, "#ff8a00") + gem(93, "#7cc4ff") + gem(107, "#fff3a0") + gem(120, "#6ddb6f");
  }
  return o;
}

// ---------- heads (drawn around 0,0 and always in their element colour) ----------
function ornament(el: ElemKey): string {
  if (el === "fire") return `<path d="M0 -10C-6 -4 -5 2 0 6C5 2 6 -4 0 -10Z" fill="#ff8a00"/><path d="M0 -4C-2 -1 -2 2 0 4C2 2 2 -1 0 -4Z" fill="#ffd23f"/>`;
  if (el === "water") return `<path d="M0 -10C5 -3 6 1 0 6C-6 1 -5 -3 0 -10Z" fill="#bff0ff" ${sk("#0b3d91", 1.5)}/>`;
  if (el === "electric") return `<path d="M2 -11L-5 1L0 1L-2 8L6 -4L1 -4Z" fill="#fff3a0" ${sk("#8a6200", 1.2)}/>`;
  return `<path d="M0 6C-8 2 -8 -6 0 -9C8 -6 8 2 0 6Z" fill="#a6e8a0" ${sk("#1b5e2a", 1.5)}/><path d="M0 5V-6" stroke="#1b5e2a" stroke-width="1.2"/>`;
}
function head(k: number, el: ElemKey, stage = 1, gold = false): string {
  const c = gold ? { ...ELEM[el], main: "#f7d25a", dark: "#9a6f00" } : ELEM[el], s = sk(c.dark, 2.5);
  const eye = (x: number) => `<circle cx="${x}" cy="-2" r="4.2" fill="#fff"/><circle cx="${x}" cy="-1.5" r="2.4" fill="${c.light}"/><circle cx="${x}" cy="-1.5" r="1.2" fill="${K}"/>`;
  const slit = (x: number) => `<ellipse cx="${x}" cy="-3" rx="3.6" ry="4" fill="${c.light}"/><ellipse cx="${x}" cy="-3" rx="1" ry="3.4" fill="${K}"/>`;
  let h = "";
  if (k === 0)
    h = `<path d="M-12 -10L-18 -24L-6 -13ZM12 -10L18 -24L6 -13Z" fill="${c.dark}"/><ellipse rx="17" ry="14" fill="${c.main}" ${s}/><ellipse cy="7" rx="9" ry="6" fill="${c.light}"/>` +
      `<circle cx="-3" cy="7" r="1.2" fill="${K}"/><circle cx="3" cy="7" r="1.2" fill="${K}"/>` + eye(-8) + eye(8);
  else if (k === 1)
    h = `<path d="M-12 -2L-26 -8L-22 6ZM12 -2L26 -8L22 6Z" fill="${c.light}" ${sk(c.dark, 2)}/><ellipse rx="13" ry="17" fill="${c.main}" ${s}/>` +
      slit(-6) + slit(6) + `<path d="M0 16V22M0 22L-3 25M0 22L3 25" stroke="#e0405a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  else if (k === 2)
    h = `<path d="M-12 -6C-30 -14 -34 8 -20 10M12 -6C30 -14 34 8 20 10" fill="none" stroke="${c.dark}" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M-12 -6C-30 -14 -34 8 -20 10M12 -6C30 -14 34 8 20 10" fill="none" stroke="#f2e4b8" stroke-width="4.5" stroke-linecap="round"/>` +
      `<ellipse rx="17" ry="13" fill="${c.main}" ${s}/><ellipse cy="7" rx="8" ry="5" fill="${c.light}"/>` + eye(-8) + eye(8);
  else
    h = `<ellipse rx="16" ry="15" fill="${c.main}" ${s}/><path d="M-13 -9L-12 -24L-6 -12L0 -28L6 -12L12 -24L13 -9Z" fill="${c.light}" ${sk(c.dark, 2)}/>` +
      eye(-7) + eye(7) + `<path d="M-12 -8L-4 -4M12 -8L4 -4" stroke="${c.dark}" stroke-width="2.5" stroke-linecap="round"/><ellipse cy="8" rx="7" ry="4" fill="${c.light}"/>`;
  const halo = stage >= 3 ? `<circle r="27" fill="${c.light}" opacity=".3"/>` : "";
  const horns = stage >= 2 && k < 2
    ? stage >= 3
      ? `<path d="M-11 -12L-19 -34L-4 -14ZM11 -12L19 -34L4 -14Z" fill="${c.main}" ${sk(c.dark, 2)}/>`
      : `<path d="M-10 -12L-14 -24L-4 -13ZM10 -12L14 -24L4 -13Z" fill="${c.light}" ${sk(c.dark, 1.5)}/>`
    : "";
  const crown = gold ? raysTri(0, -2, 19, 10, 9, 205, 335, "#fff3a0") : "";
  const eyeGlow = gold ? `<circle cx="-7" cy="-2" r="6.5" fill="${ELEM[el].light}" opacity=".4"/><circle cx="7" cy="-2" r="6.5" fill="${ELEM[el].light}" opacity=".4"/>` : "";
  return crown + halo + h + eyeGlow + horns + `<g transform="translate(0 -9) scale(.9)">${ornament(el)}</g>`;
}

// ---------- stage layout: how many heads, and where ----------
const LAYOUT = [
  { s: 0.76, heads: [{ x: 100, y: 70, r: 0, el: "fire", bx: 100 }] },
  { s: 0.86, heads: [{ x: 80, y: 46, r: -6, el: "fire", bx: 90 }, { x: 120, y: 46, r: 6, el: "water", bx: 110 }] },
  { s: 0.86, heads: [
    { x: 46, y: 56, r: -16, el: "fire", bx: 66 }, { x: 80, y: 34, r: -5, el: "water", bx: 88 },
    { x: 120, y: 34, r: 5, el: "electric", bx: 112 }, { x: 154, y: 56, r: 16, el: "grass", bx: 134 },
  ] },
];

export function clampEgg(l?: Partial<EggLook> | null): EggLook {
  const d = DEFAULT_LOOK, x = l ?? {};
  return {
    shell: pick(x.shell ?? d.shell, 4), crown: pick(x.crown ?? d.crown, 4), base: pick(x.base ?? d.base, 4), gem: pick(x.gem ?? d.gem, 4),
    color1: pick(x.color1 ?? d.color1, 8), color2: pick(x.color2 ?? d.color2, 8),
  };
}
export function isEggLook(x: unknown): x is EggLook {
  return typeof x === "object" && x !== null && "shell" in x && "gem" in x;
}

// Hidden rule: how the egg design decides what hatches. Change the numbers to reshuffle it.
function dnaFromEgg(e: EggLook): Dna {
  return {
    body: (e.shell + e.gem) % 4,
    head: (e.crown * 2 + e.base) % 4,
    legs: (e.base + e.shell * 3) % 4,
    arms: (e.gem * 3 + e.crown) % 4,
    wings: (e.crown + e.shell + e.base + 1) % 4,
    bodyColor: (e.color1 * 3 + e.color2 + 1) % 8,
    wingColor: (e.color2 * 5 + e.color1 + 2) % 8,
  };
}

const eggPath = "M100 30C138 30 160 95 160 130C160 168 132 186 100 186C68 186 40 168 40 130C40 95 62 30 100 30Z";
const EGG_GOLD = "#f2c94c";
export const HYDRA_EGG =
  `<defs><clipPath id="e-hydra"><path d="${eggPath}"/></clipPath></defs>` +
  `<path d="M82 40L88 12L100 30L112 12L118 40Z" fill="${EGG_GOLD}" ${sk("#a67c00", 2)}/>` +
  `<g clip-path="url(#e-hydra)"><rect x="30" y="20" width="70" height="100" fill="#d62828"/><rect x="100" y="20" width="70" height="100" fill="#ffc928"/>` +
  `<rect x="30" y="120" width="70" height="80" fill="#2a7fdc"/><rect x="100" y="120" width="70" height="80" fill="#3fae49"/>` +
  `<path d="M30 112L50 98L70 112L90 98L110 112L130 98L150 112L170 98" fill="none" stroke="${EGG_GOLD}" stroke-width="5"/>` +
  `<path d="M100 66L108 84L126 90L108 96L100 114L92 96L74 90L92 84Z" fill="#fff" opacity=".9"/></g>` +
  `<path d="${eggPath}" fill="none" stroke="${EGG_GOLD}" stroke-width="5"/>` +
  `<ellipse cx="76" cy="72" rx="8" ry="16" fill="#fff" opacity=".35" transform="rotate(20 76 72)"/>`;

// Shown in the egg picker until all four normal monsters are fully grown
export const LOCKED_EGG =
  `<path d="${eggPath}" fill="#343a46" stroke="#1b1f27" stroke-width="4"/>` +
  `<ellipse cx="76" cy="72" rx="8" ry="16" fill="#fff" opacity=".12" transform="rotate(20 76 72)"/>` +
  `<path d="M90 112V102Q90 90 100 90Q110 90 110 102V112" fill="none" stroke="#9aa3b5" stroke-width="6" stroke-linecap="round"/>` +
  `<rect x="82" y="110" width="36" height="30" rx="6" fill="#9aa3b5"/><circle cx="100" cy="123" r="4.5" fill="#343a46"/><rect x="98" y="125" width="4" height="9" rx="2" fill="#343a46"/>`;

// ---------- the customised egg ----------
const f1 = (n: number) => n.toFixed(1);
const star = (cx: number, cy: number, r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    pts.push(`${f1(cx + rr * Math.cos(a))} ${f1(cy + rr * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
};

function eggArt(L: EggLook): string {
  const c1 = PALETTES[L.color1], c2 = PALETTES[L.color2], s2 = sk(c2.dark, 2);
  const crowns = [
    `<path d="M82 40L88 12L98 32L106 4L114 32L126 14L122 42Z" fill="${c2.main}" ${s2}/>`,
    `<path d="M84 42C78 28 90 24 88 10C98 18 100 26 100 30C102 14 112 14 110 2C124 16 118 30 118 42Z" fill="${c2.main}" ${s2}/><path d="M94 40C92 32 100 30 100 22C106 28 108 34 106 40Z" fill="${c2.light}"/>`,
    `<path d="M86 40C70 34 66 14 78 6C78 18 90 24 96 34ZM114 40C130 34 134 14 122 6C122 18 110 24 104 34Z" fill="${c2.light}" ${s2}/>`,
    `<ellipse cx="100" cy="20" rx="30" ry="8" fill="none" stroke="${c2.light}" stroke-width="10" opacity=".3"/><ellipse cx="100" cy="20" rx="30" ry="8" fill="none" stroke="${c2.light}" stroke-width="5"/>`,
  ];
  let scales = "", row = 0;
  for (let y = 50; y < 196; y += 18, row++)
    for (let x = row % 2 ? 30 : 41; x < 180; x += 22) scales += `<path d="M${x - 11} ${y}q11 12 22 0" fill="none" stroke="${c2.dark}" stroke-width="2.5"/>`;
  const patterns = [
    [80, 110, 140, 170, 200].map((y) => `<path d="M20 ${y}L180 ${y - 40}" stroke="${c2.main}" stroke-width="9"/>`).join(""),
    scales,
    `<path d="M64 80C80 60 112 68 104 90C98 106 78 98 86 88M110 150C126 132 154 142 146 162C140 176 122 168 130 158M54 140C64 128 84 134 78 148" fill="none" stroke="${c2.light}" stroke-width="5" stroke-linecap="round"/>`,
    [[70, 84, 10], [128, 76, 8], [84, 152, 8], [130, 144, 10], [100, 58, 6], [56, 128, 6], [146, 110, 6]].map(([x, y, r]) => `<path d="${star(x, y, r)}" fill="${c2.light}"/>`).join(""),
  ];
  const bases = [
    `<ellipse cx="100" cy="176" rx="50" ry="10" fill="none" stroke="${c2.main}" stroke-width="6"/>`,
    `<path d="M50 168L40 186L58 180ZM150 168L160 186L142 180ZM76 182L72 192L86 186ZM124 182L128 192L114 186Z" fill="${c2.light}" ${s2}/>`,
    `<path d="M60 176C46 176 40 188 50 192M140 176C154 176 160 188 150 192M100 186C100 192 90 194 84 192" fill="none" stroke="${c2.dark}" stroke-width="4" stroke-linecap="round"/>`,
    `<path d="M48 176L44 160L58 172ZM152 176L156 160L142 172ZM62 186L60 170L72 182ZM138 186L140 170L128 182Z" fill="${c2.light}" ${s2}/>`,
  ];
  const gems = [
    `<path d="M100 94L116 114L100 134L84 114Z" fill="${c2.light}" ${sk(c2.dark, 3)}/><path d="M84 114H116" stroke="${c2.dark}" stroke-width="2"/>`,
    `<circle cx="100" cy="114" r="14" fill="${c2.light}" ${sk(c2.dark, 3)}/><circle cx="95" cy="109" r="4" fill="#fff" opacity=".8"/>`,
    `<path d="${star(100, 114, 19)}" fill="${c2.light}" ${sk(c2.dark, 3)}/>`,
    `<ellipse cx="100" cy="114" rx="18" ry="10" fill="#fff" ${sk(c2.dark, 3)}/><circle cx="100" cy="114" r="7" fill="${c2.main}"/><ellipse cx="100" cy="114" rx="2.5" ry="6" fill="${K}"/>`,
  ];
  return (
    `<defs><clipPath id="e-custom"><path d="${eggPath}"/></clipPath></defs>` + crowns[L.crown] +
    `<path d="${eggPath}" fill="${c1.main}"/><g clip-path="url(#e-custom)">${patterns[L.shell]}</g>` +
    `<path d="${eggPath}" fill="none" stroke="${c1.dark}" stroke-width="4"/>` + bases[L.base] + gems[L.gem] +
    `<ellipse cx="76" cy="72" rx="8" ry="16" fill="#fff" opacity=".3" transform="rotate(20 76 72)"/>`
  );
}

// ---------- wings get bigger and more layered at every stage ----------
const GLOW: Pal = { name: "glow", main: "none", dark: "#fff3a0", light: "none" };
const tf = (inner: string, sc: number, rot: number) => `<g transform="translate(84 110) rotate(${rot}) scale(${sc}) translate(-84 -110)">${inner}</g>`;

function wingSet(k: number, wp: Pal, stage: number): string {
  const back: Pal = { name: "", main: wp.dark, dark: K, light: wp.main };
  const mid: Pal = { name: "", main: wp.light, dark: wp.dark, light: wp.main };
  if (stage === 1) return tf(wing(k, wp), 0.5, 0); // small buds
  if (stage === 2) return tf(wing(k, back), 1.0, -14) + tf(wing(k, wp), 0.88, 0) + tf(wing(k, wp), 0.5, 38); // two layers plus a lower pair
  return tf(wing(k, back), 1.22, -16) + tf(wing(k, mid), 1.15, -8) + tf(wing(k, wp), 1.0, 0) + tf(wing(k, wp), 0.62, 42) + tf(wing(k, GLOW), 1.0, 0); // huge, layered, glowing edge
}

const AURA = `<defs><radialGradient id="h-aura"><stop offset="0" stop-color="#fff3a0" stop-opacity=".5"/><stop offset="1" stop-color="#fff3a0" stop-opacity="0"/></radialGradient></defs><ellipse cx="100" cy="116" rx="96" ry="84" fill="url(#h-aura)"/>`;

// ---------- the golden dragon: a 1 in 100 surprise that only shows at the final stage ----------
const GOLD: Pal = { name: "Gold", main: "#f6cf57", dark: "#9a6f00", light: "#fff6c2" };
function raysTri(cx: number, cy: number, r: number, h: number, n: number, a0: number, a1: number, color: string) {
  let out = "";
  const step = (a1 - a0) / (n - 1), da = step * 0.45;
  const pt = (deg: number, rad: number) => `${f1(cx + rad * Math.cos((deg * Math.PI) / 180))} ${f1(cy + rad * Math.sin((deg * Math.PI) / 180))}`;
  for (let i = 0; i < n; i++) {
    const a = a0 + step * i;
    out += `<path d="M${pt(a - da, r)}L${pt(a, r + h)}L${pt(a + da, r)}Z" fill="${color}"/>`;
  }
  return out;
}
const goldBack = () =>
  [[50, 9], [40, 16], [30, 23]].map(([rx, y]) => `<ellipse cx="100" cy="${y}" rx="${rx}" ry="6" fill="none" stroke="#fff3a0" stroke-width="3"/>`).join("") +
  `<g opacity=".22">${raysTri(100, 100, 40, 60, 24, 0, 345, "#ffe27a")}</g>` + raysTri(100, 100, 86, 12, 18, 0, 340, "#ffb000") +
  `<ellipse cx="100" cy="96" rx="80" ry="26" fill="none" stroke="#fff3a0" stroke-width="9" opacity=".25" transform="rotate(-16 100 96)"/>` +
  `<ellipse cx="100" cy="96" rx="80" ry="26" fill="none" stroke="#fff3a0" stroke-width="3" transform="rotate(-16 100 96)"/>`;
const goldFront = () =>
  [[22, 70], [178, 64], [14, 120], [186, 124], [38, 34], [162, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#fff3a0" opacity=".3"/><circle cx="${x}" cy="${y}" r="4.5" fill="#fff6c2" ${sk("#c9a227", 1)}/>`).join("");
const goldWings = () => {
  const gp = (m: string, d: string, l: string): Pal => ({ name: "", main: m, dark: d, light: l });
  const blades = [-54, -32, -8, 16].map((r) => `<g transform="translate(84 110) rotate(${r})"><path d="M-30 0C-50 -6 -72 -4 -94 0C-72 4 -50 6 -30 0Z" fill="#ff9f1c" ${sk("#b45f00", 1.5)}/><path d="M-34 0C-52 -2 -66 -2 -82 0C-66 2 -52 2 -34 0Z" fill="#ffd23f"/></g>`).join("");
  const starry = [[30, 50], [22, 76], [40, 28], [52, 96], [34, 112], [62, 60], [16, 94]].map(([x, y]) => `<path d="${star(x, y, 3.8)}" fill="#fff" opacity=".95"/>`).join("");
  return blades +
    tf(wing(1, gp("#e0b13c", "#8a6200", "#f6cf57")), 1.15, -40) + tf(wing(1, gp("#f6cf57", "#9a6f00", "#fff6c2")), 1.1, -18) +
    tf(wing(1, gp("#fff1b8", "#b07d00", "#ffffff")), 1.0, 6) + tf(wing(1, gp("#ffffff", "#c9a227", "#fff3a0")), 0.9, 28) + starry;
};
// stars and lines across the body, like a constellation
const constellation = (k: number) => {
  const { w, top, bottom } = SPECS[k][2];
  const pts = [[-0.5, 0.25], [-0.2, 0.4], [0.1, 0.28], [0.42, 0.42], [0.28, 0.68], [-0.3, 0.72]].map(([x, y]) => [100 + x * w, top + y * (bottom - top)]);
  return `<path d="M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}" fill="none" stroke="#fff" stroke-width="1.3" opacity=".85"/>` +
    pts.map(([x, y]) => `<path d="${star(x, y, 3)}" fill="#fff"/>`).join("");
};

// ---------- names: every design gets its own ----------
const BODY_NAMES = [["Puffscale", "Bulwark", "Titanhide"], ["Wispling", "Rivercoil", "Skywyrm"], ["Pebblet", "Ironback", "Aegiswyrm"], ["Thornlet", "Razorback", "Calamity"]];
const GOLD_NAMES = ["Solarius", "Seraphion", "Aurelion", "Helioclast"];
const WING_TITLES = ["of Night", "of Dawn", "of Dusk", "of Tides"];
const HEAD_ADJ = ["Fanged", "Venomous", "Horned", "Crowned"];
export function hydraName(look: Partial<EggLook> | null | undefined, stage: number, golden = false): string {
  if (stage <= 0) return "Prism Egg";
  const D = dnaFromEgg(clampEgg(look)), st = Math.min(stage, 3);
  if (st === 1) return BODY_NAMES[D.body][0];
  if (st === 2) return `${BODY_NAMES[D.body][1]} ${WING_TITLES[D.wings]}`;
  return `${golden ? GOLD_NAMES[D.body] : `${HEAD_ADJ[D.head]} ${BODY_NAMES[D.body][2]}`} ${WING_TITLES[D.wings]}`;
}

// ---------- the whole hydra: stage 0 = the egg, stages 1 to 3 = what hatches ----------
export function hydraSvg(look: Partial<EggLook> | null | undefined, stage: number, golden = false): string {
  const egg = look ? clampEgg(look) : null;
  if (stage <= 0) return egg ? eggArt(egg) : HYDRA_EGG;
  const D = dnaFromEgg(egg ?? clampEgg(null));
  const st = Math.min(stage, 3), gold = golden && st === 3;
  const bp = gold ? GOLD : PALETTES[D.bodyColor], wp = PALETTES[D.wingColor];
  const lay = LAYOUT[st - 1], lift = LIFT[st - 1];
  const up = (x: string) => `<g transform="translate(0 ${-lift})">${x}</g>`;
  const both = (x: string) => x + mir(x);
  const wings = gold ? goldWings() : wingSet(D.wings, wp, st);
  const necks = lay.heads.map((h) => {
    const d = `M${h.bx} ${124 - lift}C${h.bx} ${h.y + 52} ${h.x} ${h.y + 42} ${h.x} ${h.y + 14}`;
    return `<path d="${d}" fill="none" stroke="${bp.dark}" stroke-width="20" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${bp.main}" stroke-width="14" stroke-linecap="round"/>`;
  }).join("");
  const heads = lay.heads.map((h) => `<g transform="translate(${h.x} ${h.y}) rotate(${h.r})">${head(D.head, h.el as ElemKey, st, gold)}</g>`).join("");
  const legsG = `<g transform="translate(0 182) scale(1 ${1 + lift / 38}) translate(0 -182)">${both(legs(D.legs, bp))}</g>`; // legs get longer as it stands up
  const armsG = st === 1 ? `<g transform="translate(0 22)">${both(arms(D.arms, bp))}</g>` : up(both(arms(D.arms, bp))); // stage 1 crawls on all fours
  const bodyG = up(tail(D.body, st, bp) + torso(D.body, st, bp) + bodyOverlay(D.body, st, bp) + (gold ? constellation(D.body) : "") + (st === 3 ? mane(bp) : ""));
  return (
    `<g transform="translate(100 180) scale(${lay.s}) translate(-100 -180)">` + (gold ? goldBack() : st === 3 ? AURA : "") +
    up(wings + mir(wings)) + legsG + necks + bodyG + armsG + heads + (gold ? goldFront() : "") + `</g>`
  );
}