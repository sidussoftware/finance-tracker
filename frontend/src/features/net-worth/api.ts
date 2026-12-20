import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type {
  MonthResponse,
  MonthValue,
  Page,
  Position,
  PositionInput,
  SummaryResponse,
} from "./types";

const netWorth = ["net-worth"] as const;

function useInvalidatingMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: netWorth }),
  });
}

export const usePositions = () =>
  useQuery({
    queryKey: [...netWorth, "positions"],
    // shortcut: one page of 100 (the API maximum); add paging past 100 positions.
    queryFn: () => api<Page<Position>>("/net-worth/positions?size=100"),
    select: (page) => page.content,
  });

export const useCreatePosition = () =>
  useInvalidatingMutation((input: PositionInput) =>
    api<Position>("/net-worth/positions", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );

export const useUpdatePosition = () =>
  useInvalidatingMutation(
    (p: PositionInput & Pick<Position, "id" | "archived" | "version">) =>
      api<Position>(`/net-worth/positions/${p.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: p.name,
          type: p.type,
          currency: p.currency,
          archived: p.archived,
          version: p.version,
        }),
      }),
  );

export const useDeletePosition = () =>
  useInvalidatingMutation((id: string) =>
    api<void>(`/net-worth/positions/${id}`, { method: "DELETE" }),
  );

export const useMonth = (month: string | null) =>
  useQuery({
    queryKey: [...netWorth, "months", month],
    queryFn: () => api<MonthResponse>(`/net-worth/months/${month}`),
    enabled: month !== null,
  });

export function useSaveMonth(month: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: MonthValue[]) =>
      api<MonthResponse>(`/net-worth/months/${month}`, {
        method: "PUT",
        body: JSON.stringify({ values }),
      }),
    onSuccess: (saved) => {
      // The response is the month as now stored: show it without a refetch.
      queryClient.setQueryData([...netWorth, "months", month], saved);
      return queryClient.invalidateQueries({
        queryKey: netWorth,
        predicate: (query) => query.queryKey[2] !== month,
      });
    },
  });
}

export const useSummary = () =>
  useQuery({
    queryKey: [...netWorth, "summary"],
    queryFn: () => api<SummaryResponse>("/net-worth/summary"),
  });
