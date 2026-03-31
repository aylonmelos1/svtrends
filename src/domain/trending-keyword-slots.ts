export const TRENDING_KEYWORD_SLOTS = ["00h", "08h", "12h", "16h", "20h"] as const;

export type TrendingKeywordSlot = (typeof TRENDING_KEYWORD_SLOTS)[number];

const slotHours: Record<TrendingKeywordSlot, number> = {
  "00h": 0,
  "08h": 8,
  "12h": 12,
  "16h": 16,
  "20h": 20,
};

export const getTrendingKeywordSlotForDate = (input: Date): TrendingKeywordSlot => {
  const hour = input.getHours();

  if (hour >= 20) return "20h";
  if (hour >= 16) return "16h";
  if (hour >= 12) return "12h";
  if (hour >= 8) return "08h";
  return "00h";
};

export const startOfLocalDay = (input: Date): Date =>
  new Date(input.getFullYear(), input.getMonth(), input.getDate(), 0, 0, 0, 0);

export const isTrendingKeywordSlot = (value: string): value is TrendingKeywordSlot =>
  TRENDING_KEYWORD_SLOTS.includes(value as TrendingKeywordSlot);

export const normalizeTrendingKeywordSlot = (
  value: string | undefined,
): TrendingKeywordSlot | undefined => {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim();
  return isTrendingKeywordSlot(normalized) ? normalized : undefined;
};

export const getSlotExecutionDate = (
  baseDate: Date,
  slot: TrendingKeywordSlot,
): Date =>
  new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    slotHours[slot],
    0,
    0,
    0,
  );
