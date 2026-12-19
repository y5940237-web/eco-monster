"use client";
import { useState } from "react";
import { BUDDY_AT, buddyBoost, buddyLevel } from "./gameData";
import { Monster, monsterName } from "./Monster";
import { Element } from "./monsterArt";
import { HydraLook } from "./hydraArt";

export type BuddyView = { element: Element; look: HydraLook | null; golden: boolean; stage: number };
export type Candidate = BuddyView & { key: string; kind: "current" | "guardian"; guardianId: number | null; buddyXp: number };

// Small card on the main screen
export function BuddyCard({ buddy, level, boost, onOpen }: { buddy: BuddyView | null; level: number; boost: number; onOpen: () => void }) {
  return (
    <section className="buddy-card">
      <div>
        {buddy ? <Monster element={buddy.element} stage={buddy.stage} look={buddy.look} golden={buddy.golden} size={84} /> : <span className="mystery big" aria-hidden="true">?</span>}
      </div>
      <div>
        <h3>Buddy Corner</h3>
        <p className="muted">
          {buddy ? `${monsterName(buddy.element, buddy.stage, buddy.look, buddy.golden)} · Level ${level} · ×${boost.toFixed(1)} XP` : "Pick a buddy to boost all the XP you earn."}
        </p>
        <button className="btn" onClick={onOpen}>Open Buddy Corner</button>
      </div>
    </section>
  );
}

// Full screen: choose any dragon you have as your buddy, as often as you like
export default function BuddyCorner({
  candidates,
  activeKey,
  onPick,
  onBack,
}: {
  candidates: Candidate[];
  activeKey: string | null;
  onPick: (kind: "current" | "guardian", guardianId: number | null) => Promise<boolean>;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const active = candidates.find((c) => c.key === activeKey) ?? null;

  async function pick(c: Candidate) {
    if (busy || c.key === activeKey) return;
    setBusy(true);
    setErr("");
    const ok = await onPick(c.kind, c.guardianId);
    setBusy(false);
    if (!ok) setErr("Couldn’t change your buddy. Please try again.");
  }

  const level = active ? buddyLevel(active.buddyXp) : 0;
  const from = active ? BUDDY_AT[level - 1] : 0;
  const to = active ? BUDDY_AT[level] : undefined;
  const pct = active ? (to === undefined ? 100 : ((active.buddyXp - from) / (to - from)) * 100) : 0;

  return (
    <main className="wrap">
      <header>
        <h1>Buddy Corner</h1>
        <p>Your buddy levels up whenever you earn XP, and every level boosts all your XP.</p>
      </header>

      <section className="monster">
        {active ? (
          <>
            <div className="face"><Monster element={active.element} stage={active.stage} look={active.look} golden={active.golden} size={170} /></div>
            <h2>{monsterName(active.element, active.stage, active.look, active.golden)}</h2>
            <p className="muted">Buddy level {level}{to === undefined ? " (max)" : ""} · ×{buddyBoost(level).toFixed(1)} XP</p>
            <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
            <p className="xp">{active.buddyXp} buddy XP{to === undefined ? "" : ` · ${to - active.buddyXp} to level ${level + 1}`}</p>
          </>
        ) : (
          <p className="xp">No buddy yet. Pick one below!</p>
        )}
      </section>

      <section className="studio-row">
        <h3>Boost by level</h3>
        <p className="muted small">{BUDDY_AT.map((_, i) => `Lv ${i + 1}: ×${buddyBoost(i + 1).toFixed(1)}`).join(" · ")}</p>
      </section>

      <h3 className="buddy-heading">Choose your buddy</h3>
      <div className="buddy-grid">
        {candidates.map((c) => {
          const l = buddyLevel(c.buddyXp);
          return (
            <button key={c.key} className={`choice ${c.key === activeKey ? "on" : ""}`} aria-pressed={c.key === activeKey} disabled={busy} onClick={() => pick(c)}>
              <Monster element={c.element} stage={c.stage} look={c.look} golden={c.golden} size={96} />
              <b>{monsterName(c.element, c.stage, c.look, c.golden)}</b>
              <small>{c.kind === "current" ? "Growing now" : "Guardian"} · Lv {l} · ×{buddyBoost(l).toFixed(1)}</small>
              {c.key === activeKey && <span className="tag">Buddy</span>}
            </button>
          );
        })}
      </div>

      {err && <p className="muted" role="status">{err}</p>}
      <div className="choose-actions"><button className="btn" onClick={onBack}>Back to my monster</button></div>
    </main>
  );
}