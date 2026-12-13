import { axiosInstance } from "@/shared/api/axiosInstance";
import { authHeaders } from "@/shared/api/authHeaders";
import type {
  CurrencyBalance,
  CurrencyOperation,
  DepositWithdrawDto,
} from "../model/types";

export const balanceApi = {
  getBalances: async (
    accountId: number,
    token?: string | null,
  ): Promise<CurrencyBalance[]> => {
    const response = await axiosInstance.get<CurrencyBalance[]>(
      `/api/accounts/${accountId}/balances`,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  deposit: async (
    accountId: number,
    data: DepositWithdrawDto,
    token?: string | null,
  ): Promise<string> => {
    const response = await axiosInstance.post<string>(
      `/api/accounts/${accountId}/balances/deposit`,
      data,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  withdraw: async (
    accountId: number,
    data: DepositWithdrawDto,
    token?: string | null,
  ): Promise<string> => {
    const response = await axiosInstance.post<string>(
      `/api/accounts/${accountId}/balances/withdraw`,
      data,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  getCurrencyOperations: async (
    accountId: number,
    token?: string | null,
  ): Promise<CurrencyOperation[]> => {
    const response = await axiosInstance.get<CurrencyOperation[]>(
      `/api/operations/currency`,
      {
        headers: authHeaders(token),
        params: { accountId },
      },
    );
    return response.data;
  },
};
