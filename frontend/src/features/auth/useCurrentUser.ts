import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

export type CurrentUser = { username: string };

export const currentUserKey = ["auth", "me"] as const;

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: () => api<CurrentUser>("/auth/me"),
    retry: false,
  });
}
