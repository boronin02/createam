export const INCOME_TYPES = {
  DIVIDEND: 1,
  COUPON: 2,
} as const;

export type IncomeType = (typeof INCOME_TYPES)[keyof typeof INCOME_TYPES];

export type CreateIncomeDto = {
  idAccount: number;
  idSecurity: number;
  amount: number;
  idIncomeType: IncomeType;
  paymentDate: string; // YYYY-MM-DD
};
