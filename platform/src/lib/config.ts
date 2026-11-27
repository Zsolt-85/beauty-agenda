/**
 * Business rules that are not per-provider data.
 *
 * These values are binding for every later task: the $20 operating fee, the
 * 30-day free trial, the $5 referral credit, the 30-day attribution window,
 * the 12-month cap per (client, origin) pair and the 24-hour auto-completion.
 */
export const BUSINESS = {
  feeMonthlyUsd: 20,
  trialDays: 30,
  creditUsd: 5,
  attributionDays: 30,
  creditPairMonths: 12,
  completionHours: 24,
} as const;

export type BusinessConfig = typeof BUSINESS;
