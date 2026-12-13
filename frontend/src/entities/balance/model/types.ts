export type CurrencyBalance = {
  idAccount: number;
  currencyCode: string; // "RUB", "USD", "CNY"
  currencyName: string; // "Российский рубль"
  amount: number;
};

export type DepositWithdrawDto = {
  amount: number;
  currencyId: number;
};

export type CurrencyOperation = {
  idOperation: number;
  operationDate: string;
  operationType: string; // "DEPOSIT", "WITHDRAW", "EXCHANGE"
  currencyCode: string;
  amount: number;
  description: string;
};
