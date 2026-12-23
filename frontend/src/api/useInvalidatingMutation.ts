import {
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

/** A change to a feature's data: everything read under its key is read again. */
export function useInvalidatingMutation<T, R>(
  queryKey: QueryKey,
  mutationFn: (input: T) => Promise<R>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
}
