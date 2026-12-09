export const OPERATION_TYPES = {
  BUY: 1,
  SELL: 2,
} as const;

export type OperationType =
  (typeof OPERATION_TYPES)[keyof typeof OPERATION_TYPES];

export type CreateOperationDto = {
  idAccount: number;
  idSecurity: number;
  idOperationType: OperationType;
  quantity: number;
  price: number;
  commission: number;
};
