import type { Flashcard } from "@/lib/types";

const DAY = 24 * 60 * 60 * 1000;

export type RecallQuality = 0 | 3 | 4 | 5;

export const QUALITY_LABELS: { quality: RecallQuality; label: string; hint: string }[] = [
  { quality: 0, label: "完全忘了", hint: "重新学习" },
  { quality: 3, label: "有点印象", hint: "1 天后" },
  { quality: 4, label: "基本记得", hint: "间隔拉长" },
  { quality: 5, label: "脱口而出", hint: "间隔最长" },
];

/**
 * SM-2 间隔重复算法（简化版）。
 * quality：0 忘记 / 3 困难 / 4 良好 / 5 轻松
 * 评分低于 3 时重置复习轮次，并把难度系数下调，卡片会更频繁出现。
 */
export function schedule(card: Flashcard, quality: RecallQuality): Flashcard {
  let { ease, interval, reps, lapses } = card;

  if (quality < 3) {
    reps = 0;
    lapses += 1;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.max(1, Math.round(interval * ease));
  }

  ease = Math.max(
    1.3,
    ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );

  return {
    ...card,
    ease: Number(ease.toFixed(2)),
    interval,
    reps,
    lapses,
    due: Date.now() + interval * DAY,
    lastReviewed: Date.now(),
  };
}

export function isDue(card: Flashcard, now = Date.now()) {
  return card.due <= now;
}

export function dueCards(cards: Flashcard[], now = Date.now()) {
  return cards
    .filter((card) => isDue(card, now))
    .sort((a, b) => a.due - b.due);
}

export function formatDue(due: number, now = Date.now()) {
  const diff = due - now;
  if (diff <= 0) return "今日待复习";
  const days = Math.ceil(diff / DAY);
  return `${days} 天后`;
}
