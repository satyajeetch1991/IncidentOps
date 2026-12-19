import { useMutation } from "@tanstack/react-query";
import { cache, errorText, notify } from "../lib/api";
export function useAction(fn, onSuccess) {
  return useMutation({
    mutationFn: fn,
    onSuccess: async (data) => {
      await cache.invalidateQueries();
      onSuccess?.(data);
    },
    onError: (e) => notify(errorText(e)),
  });
}
