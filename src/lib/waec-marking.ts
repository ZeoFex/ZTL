/**
 * "Mark like WAEC": why marks were lost, and essays on WAEC's own split.
 * The reasons come from what the Chief Examiners' reports repeat every year.
 */

export type LossReason = { key: string; label: string; tip: string };

export const LOSS_REASONS: LossReason[] = [
  {
    key: "spelling",
    label: "Spelling",
    tip: "Learn to spell the key words of each topic. Examiners take marks off for misspelt terms.",
  },
  {
    key: "question",
    label: "Didn't answer the question",
    tip: "Underline the command word and the key words first, then answer exactly what was asked.",
  },
  {
    key: "listing",
    label: "Listed, not explained",
    tip: "When it says explain or discuss, write Point → Explain → Example, not one-word points.",
  },
  {
    key: "working",
    label: "No working shown",
    tip: "Show every step. Most marks are for the method, not only the final answer.",
  },
  {
    key: "units",
    label: "Units missing or wrong",
    tip: "Write the unit with every answer, such as m/s, cm² or GH₵.",
  },
  {
    key: "diagram",
    label: "Diagram or graph",
    tip: "Use a sharp pencil, label every part, and give a title and a scale.",
  },
  {
    key: "copied",
    label: "Copied from the passage",
    tip: "Use your own words. Sentences lifted from the passage get no marks.",
  },
  {
    key: "rubric",
    label: "Broke the answering rules",
    tip: "Answer the number of questions asked, start each answer on a new page and number it.",
  },
  {
    key: "english",
    label: "Grammar and expression",
    tip: "Write full, clear sentences and read your answer back before you hand it in.",
  },
  {
    key: "incomplete",
    label: "Unfinished",
    tip: "Share your time by the marks and leave a few minutes to check.",
  },
  {
    key: "accuracy",
    label: "Wrong fact or slip",
    tip: "Check facts against your notes and redo calculations at the end.",
  },
];

const REASON_KEYS = new Set(LOSS_REASONS.map((reason) => reason.key));
export const MAX_LOSS_COUNT = 50;

export function lossReason(key: string) {
  return LOSS_REASONS.find((reason) => reason.key === key) ?? null;
}

/** Keep known reasons with a whole count of 1 to MAX_LOSS_COUNT. */
export function cleanLosses(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!REASON_KEYS.has(key)) continue;
    const count = typeof raw === "number" ? Math.round(raw) : NaN;
    if (count >= 1) out[key] = Math.min(MAX_LOSS_COUNT, count);
  }
  return out;
}

/** The reasons in the usual order, with labels and tips, most marks lost first. */
export function lossList(value: unknown) {
  const losses = cleanLosses(value);
  return LOSS_REASONS.filter((reason) => losses[reason.key])
    .map((reason) => ({ ...reason, count: losses[reason.key] }))
    .sort((a, b) => b.count - a.count);
}

/** Add up the reasons over many pieces of homework. */
export function tallyLosses(values: unknown[]) {
  const total: Record<string, number> = {};
  for (const value of values) {
    for (const [key, count] of Object.entries(cleanLosses(value))) {
      total[key] = (total[key] ?? 0) + count;
    }
  }
  return LOSS_REASONS.filter((reason) => total[reason.key])
    .map((reason) => ({ ...reason, count: total[reason.key] }))
    .sort((a, b) => b.count - a.count);
}

/** WAEC's split for continuous writing (English Language essay), 50 marks. */
export const ESSAY_PARTS = [
  { key: "content", label: "Content", max: 10 },
  { key: "organisation", label: "Organisation", max: 10 },
  { key: "expression", label: "Expression", max: 20 },
  { key: "mechanical", label: "Mechanical accuracy", max: 10 },
] as const;

export type EssayKey = (typeof ESSAY_PARTS)[number]["key"];
export type EssayScores = Record<EssayKey, number>;
export const ESSAY_TOTAL = ESSAY_PARTS.reduce((sum, part) => sum + part.max, 0);

/** A full, in-range essay score, or null. Halves are allowed. */
export function cleanEssay(value: unknown): EssayScores | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const out = {} as EssayScores;
  for (const part of ESSAY_PARTS) {
    const score = raw[part.key];
    if (typeof score !== "number" || !Number.isFinite(score)) return null;
    const halves = Math.round(score * 2) / 2;
    if (halves < 0 || halves > part.max) return null;
    out[part.key] = halves;
  }
  return out;
}

export function essayTotal(scores: EssayScores) {
  return ESSAY_PARTS.reduce((sum, part) => sum + scores[part.key], 0);
}

/* ------------------------------------------------------------------ */
/* Photos of handwritten work                                          */
/* ------------------------------------------------------------------ */

export const MAX_PHOTOS = 8;

export type HomeworkPhoto = { url: string; name: string };
export type MarkedPhoto = { index: number; url: string };

export function cleanPhotos(value: unknown): HomeworkPhoto[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is HomeworkPhoto =>
        Boolean(item) && typeof item.url === "string" && item.url.length <= 600
    )
    .slice(0, MAX_PHOTOS)
    .map((item) => ({
      url: item.url,
      name: typeof item.name === "string" && item.name.trim() ? item.name.slice(0, 200) : "Page",
    }));
}

export function cleanMarkedPhotos(value: unknown, photoCount: number): MarkedPhoto[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const out: MarkedPhoto[] = [];
  for (const item of value) {
    if (!item || typeof item.url !== "string" || item.url.length > 600) continue;
    const index = Number(item.index);
    if (!Number.isInteger(index) || index < 0 || index >= photoCount || seen.has(index)) continue;
    seen.add(index);
    out.push({ index, url: item.url });
  }
  return out.sort((a, b) => a.index - b.index);
}
