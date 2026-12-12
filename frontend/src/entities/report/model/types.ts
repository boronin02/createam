export type OperationReportItem = {
  id_operation: number;
  operation_date: string;
  account_number: string;
  operation_type: string;
  ticker: string;
  security_name: string;
  quantity: number;
  price: number;
  total_amount: number;
  commission: number;
};

export type IncomeReportItem = {
  id_payment: number;
  payment_date: string;
  account_number: string;
  ticker: string;
  security_name: string;
  amount: number;
  income_type: string;
};

export type FreshnessReport = {
  status: "FRESH" | "STALE";
  // смореть фронтенд
};

export type CommissionReportItem = {
  id_account: number;
  account_number: string;
  day: string;
  total_commission: number;
  operations_count: number;
};
