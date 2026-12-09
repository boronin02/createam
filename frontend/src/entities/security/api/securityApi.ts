// securityApi.ts
import { axiosInstance } from "@/shared/api/axiosInstance";
import type {
  Security,
  SecurityHistoryItem,
  SecurityHistoryParams,
} from "../model/types";

const authHeaders = (token?: string | null) =>
  token ? { Authorization: `Bearer ${token}` } : undefined;

export const securityApi = {
  getAll: async (token?: string | null): Promise<Security[]> => {
    const response = await axiosInstance.get<Security[]>("/api/securities", {
      headers: authHeaders(token),
    });
    return response.data;
  },

  getByTicker: async (
    ticker: string,
    token?: string | null,
  ): Promise<Security> => {
    const response = await axiosInstance.get<Security>(
      `/api/securities/${encodeURIComponent(ticker)}`,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  getHistory: async (
    ticker: string,
    token?: string | null,
    params?: SecurityHistoryParams,
  ): Promise<SecurityHistoryItem[]> => {
    const response = await axiosInstance.get<SecurityHistoryItem[]>(
      `/api/securities/${encodeURIComponent(ticker)}/history`,
      { headers: authHeaders(token), params },
    );
    return response.data;
  },

  sync: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync",
      null,
      {
        headers: authHeaders(token),
      },
    );
    return response.data;
  },

  syncMarket: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync/market",
      null,
      {
        headers: authHeaders(token),
      },
    );
    return response.data;
  },

  syncBonds: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync/bonds",
      null,
      {
        headers: authHeaders(token),
      },
    );
    return response.data;
  },
};
