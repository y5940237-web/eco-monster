"use client";
import { BADGES, DailyStatus, QUESTS, QUEST_ALL_REWARD } from "./gameData";

// Streak and the three daily quests
export function DailyPanel({ status }: { status: DailyStatus | null }) {
  if (!status) return null;
  const have = { litter: status.litter, refund: status.refund, walk: status.walk };
  return (
    <section className="daily">
      <h3>Daily quests</h3>
      <p className="muted">🔥 {status.streak}-day streak · best {status.best_streak}</p>
      {QUESTS.map((q) => {
        const n = Math.min(have[q.kind], q.need);
        const done = status.done.includes(q.id);
        return (
          <div key={q.id} className="quest">
            <div className="quest-top">
              <span>{done ? "✅ " : ""}{q.label}</span>
              <b>+{q.reward} XP</b>
            </div>
            <div className="qbar" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={q.need}>
              <div style={{ width: `${(n / q.need) * 100}%` }} />
            </div>
            <small>{n.toLocaleString()} / {q.need.toLocaleString()}</small>
          </div>
        );
      })}
      <p className="muted small">
        {status.done.includes("all3") ? "✅ All three done! Bonus claimed." : `Finish all three for a +${QUEST_ALL_REWARD} XP bonus.`}
      </p>
    </section>
  );
}

// Every badge, earned ones in color
export function BadgeShelf({ earned }: { earned: string[] }) {
  return (
    <section className="badges">
      <h3>Badges ({earned.length}/{BADGES.length})</h3>
      <div className="badge-grid">
        {BADGES.map((b) => {
          const got = earned.includes(b.id);
          return (
            <div key={b.id} className={`badge ${got ? "got" : ""}`}>
              <span className="badge-icon" aria-hidden="true">{got ? b.icon : "🔒"}</span>
              <b>{b.name}</b>
              <small>{b.desc}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}