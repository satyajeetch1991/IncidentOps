import axios from "axios";
import { QueryClient, useQuery } from "@tanstack/react-query";
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000/api/v1",
  timeout: 15000,
});
export const errorText = (e) =>
  e.response?.data?.error?.message || e.message || "Request failed";
export const fetchData = (path, params) =>
  api.get(path, { params }).then((r) => r.data.data);
export const useData = (path, params, options) =>
  useQuery({
    ...options,
    queryKey: [path, params],
    queryFn: () => fetchData(path, params),
  });
export function notify(message) {
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
}
