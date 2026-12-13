import { axiosInstance } from "@/shared/api/axiosInstance";
import { authHeaders } from "@/shared/api/authHeaders"; // Убедись, что этот хелпер у тебя есть
import type {
  Security,
  SecurityHistoryItem,
  SecurityHistoryParams,
  SecurityPriceChange,
} from "../model/types";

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

  getPriceChange: async (
    ticker: string,
    from: string,
    till: string,
    token?: string | null,
  ): Promise<SecurityPriceChange> => {
    const response = await axiosInstance.get<SecurityPriceChange>(
      `/api/securities/${encodeURIComponent(ticker)}/price-change`,
      {
        headers: authHeaders(token),
        params: { from, till },
      },
    );
    return response.data;
  },

  sync: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync",
      null,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  syncMarket: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync/market",
      null,
      { headers: authHeaders(token) },
    );
    return response.data;
  },

  syncBonds: async (token?: string | null): Promise<string> => {
    const response = await axiosInstance.post<string>(
      "/api/securities/sync/bonds",
      null,
      { headers: authHeaders(token) },
    );
    return response.data;
  },
};
