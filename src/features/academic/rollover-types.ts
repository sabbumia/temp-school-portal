export const PROMOTION_OUTCOMES = ["promote", "repeat", "graduate", "transfer_out"] as const;
export type PromotionOutcome = (typeof PROMOTION_OUTCOMES)[number];
