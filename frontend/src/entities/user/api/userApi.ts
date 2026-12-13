import { axiosInstance } from "@/shared/api/axiosInstance";
import { authHeaders } from "@/shared/api/authHeaders";
import type { CurrentUser } from "../model/types";

export const userApi = {
  getMe: async (token?: string | null): Promise<CurrentUser> => {
    const response = await axiosInstance.get<CurrentUser>("/api/auth/me", {
      headers: authHeaders(token),
    });
    return response.data;
  },
  updateMe: async (
    data: Partial<CurrentUser>,
    token?: string | null,
  ): Promise<CurrentUser> => {
    const response = await axiosInstance.put<CurrentUser>(
      "/api/auth/me",
      data,
      { headers: authHeaders(token) },
    );
    return response.data;
  },
};
