export interface PricingTier {
  name: string;
  minClinicians: number;
  maxClinicians: number | null; // null = unbounded (Enterprise)
  monthly: number | null; // null = custom pricing
  yearly: number | null; // total annual price, null = custom
}

export const PRICING_TIERS: PricingTier[] = [
  { name: "Tier 1", minClinicians: 5, maxClinicians: 15, monthly: 249, yearly: 2689 },
  { name: "Tier 2", minClinicians: 16, maxClinicians: 30, monthly: 399, yearly: 4299 },
  { name: "Enterprise", minClinicians: 31, maxClinicians: null, monthly: null, yearly: null },
];

export function tierForClinicianCount(count: number): PricingTier {
  return PRICING_TIERS.find((t) => count >= t.minClinicians && (t.maxClinicians === null || count <= t.maxClinicians)) ?? PRICING_TIERS[0];
}

export const ADDED_SESSION_VALUE = 130; // $ revenue value per added session, per the ROI calculator
