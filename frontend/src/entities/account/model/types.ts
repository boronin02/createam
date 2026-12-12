export type Account = {
  idAccount: number;
  accountNumber: string;
  name: string;
  currencyCode: string;
};

export type AccountSummary = {
  idAccount: number;
  accountNumber: string;
  accountName: string;
  totalAssets: number;
  totalValue: number;
  totalPnl: number;
  yieldPercent: number;
};

export type AccountYield = {
  accountId: number;
  periodFrom: string;
  periodTo: string;
  startValue: number;
  endValue: number;
  netCashFlow: number;
  dividends: number;
  yieldRub: number;
  yieldPercent: number;
};

export type CreateAccountDto = {
  accountNumber: string;
  name: string;
  currencyId: number;
};

export type UpdateAccountDto = {
  name: string;
};
