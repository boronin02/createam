// import { axiosInstance } from "./axiosInstance";

// const getEndpoints = [
//   "/api/auth/me",
//   "/api/accounts",
//   "/api/accounts/summary",
//   "/api/securities",
//   "/api/reports/operations",
//   "/api/reports/incomes",
//   "/api/reports/freshness",
//   "/api/reports/commissions",
// ];

// export async function collectApiResponses(token: string) {
//   const results: Record<string, unknown> = {};

//   const requests = [
//     ...getEndpoints.map((url) => ({
//       url,
//       params: undefined as Record<string, string> | undefined,
//     })),
//   ];

//   for (const request of requests) {
//     try {
//       const response = await axiosInstance.get(request.url, {
//         headers: {
//           Authorization: `Bearer ${token}`,
//         },
//         params: request.params,
//       });

//       results[request.url] = response.data;

//       console.log(`✅ ${request.url}`, response.data);
//     } catch (error: any) {
//       results[request.url] = {
//         status: error.response?.status ?? "NETWORK_ERROR",
//         data: error.response?.data ?? error.message,
//       };

//       console.error(`❌ ${request.url}`, results[request.url]);
//     }
//   }

//   console.log("Все ответы API:", results);

//   const blob = new Blob([JSON.stringify(results, null, 2)], {
//     type: "application/json",
//   });

//   const link = document.createElement("a");
//   link.href = URL.createObjectURL(blob);
//   link.download = "api-responses.json";
//   link.click();

//   URL.revokeObjectURL(link.href);

//   return results;
// }
