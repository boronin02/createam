import { axiosInstance } from "@/shared/api/axiosInstance";
import { authHeaders } from "@/shared/api/authHeaders";
import type { CreateIncomeDto } from "../model/types";

export const incomeApi = {
  create: async (
    data: CreateIncomeDto,
    token?: string | null,
  ): Promise<string> => {
    const response = await axiosInstance.post<string>("/api/incomes", data, {
      headers: authHeaders(token),
    });
    return response.data;
  },
};
