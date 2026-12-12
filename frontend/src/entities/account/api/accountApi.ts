import { axiosInstance } from "@/shared/api/axiosInstance";
import type {
  Account,
  AccountSummary,
  CreateAccountDto,
  UpdateAccountDto,
} from "../model/types";

const authConfig = (token: string) => ({
  headers: {
    Authorization: `Bearer ${token}`,
  },
});

export const accountApi = {
  getMyAccounts: async (token: string): Promise<Account[]> => {
    const response = await axiosInstance.get<Account[]>(
      "/api/accounts",
      authConfig(token),
    );

    return response.data;
  },

  getSummary: async (token: string): Promise<AccountSummary[]> => {
    const response = await axiosInstance.get<AccountSummary[]>(
      "/api/accounts/summary",
      authConfig(token),
    );

    return response.data;
  },

  create: async (data: CreateAccountDto, token: string): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/accounts",
      data,
      authConfig(token),
    );

    return response.data;
  },

  updateName: async (
    id: number,
    data: UpdateAccountDto,
    token: string,
  ): Promise<string> => {
    const response = await axiosInstance.post<string>(
      `/api/accounts/${id}`,
      data,
      authConfig(token),
    );

    return response.data;
  },

  delete: async (id: number, token: string): Promise<string> => {
    const response = await axiosInstance.delete<string>(
      `/api/accounts/${id}`,
      authConfig(token),
    );

    return response.data;
  },
};
