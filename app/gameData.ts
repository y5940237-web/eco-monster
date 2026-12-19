// Shared numbers for buddies, daily quests and badges.
// Keep BUDDY_AT, the quests and the 0.2 boost in sync with buddy-quests.sql.

export const BUDDY_AT = [0, 200, 500, 1000, 2000]; // buddy XP needed for levels 1 to 5
export function buddyLevel(xp: number): number {
  let l = 1;
  BUDDY_AT.forEach((a, i) => {
    if (xp >= a) l = i + 1;
  });
  return l;
}
export const buddyBoost = (level: number) => 1 + 0.2 * level; // level 1 = x1.2 ... level 5 = x2.0

export const QUESTS = [
  { id: "litter3", label: "Spot 3 pieces of litter", kind: "litter", need: 3, reward: 30 },
  { id: "refund1", label: "Recycle once", kind: "refund", need: 1, reward: 30 },
  { id: "walk3000", label: "Walk 3,000 steps", kind: "walk", need: 3000, reward: 30 },
] as const;
export const QUEST_ALL_REWARD = 50;

export const BADGES = [
  { id: "first_cleanup", icon: "🧹", name: "First cleanup", desc: "Spot litter for the first time" },
  { id: "litter_25", icon: "🗑️", name: "Litter hunter", desc: "Spot 25 pieces of litter" },
  { id: "recycler", icon: "♻️", name: "Recycler", desc: "Recycle 5 times" },
  { id: "walker_10k", icon: "👟", name: "Trail walker", desc: "Walk 10,000 steps" },
  { id: "streak_3", icon: "🔥", name: "On a roll", desc: "3-day streak" },
  { id: "streak_7", icon: "🌟", name: "Week warrior", desc: "7-day streak" },
  { id: "streak_30", icon: "🏆", name: "Eco legend", desc: "30-day streak" },
  { id: "quest_first", icon: "✅", name: "Quest taker", desc: "Finish a daily quest" },
  { id: "quest_10", icon: "🎯", name: "Quest master", desc: "Finish 10 daily quests" },
  { id: "first_buddy", icon: "🤝", name: "Best buddies", desc: "Choose your first buddy" },
  { id: "buddy_max", icon: "⭐", name: "Buddy bond", desc: "Reach buddy level 5" },
  { id: "first_guardian", icon: "🛡️", name: "First Guardian", desc: "Fully grow a monster" },
  { id: "all_four", icon: "🌈", name: "Four elements", desc: "Fully grow fire, water, electric and grass" },
  { id: "hydra_done", icon: "🐉", name: "Hydra tamer", desc: "Fully grow a Hydra" },
  { id: "golden", icon: "✨", name: "Golden touch", desc: "Hatch a golden dragon" },
  { id: "god_of_life", icon: "👑", name: "God of Life", desc: "Evolve a golden dragon into the God of Life" },
] as const;

export type DailyStatus = {
  streak: number;
  best_streak: number;
  active_today: boolean;
  litter: number;
  refund: number;
  walk: number;
  done: string[];
};

// What the server sends back after XP is awarded
export type XpResult = {
  awarded: number;
  bonus: number;
  boost: number;
  buddy_xp: number | null;
  buddy_level: number | null;
  leveled_up: boolean;
  new_quests: string[];
  new_badges: string[];
  status: DailyStatus;
};