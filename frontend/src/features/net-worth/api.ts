import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { allPages, api, save } from "../../api/client";
import { useInvalidatingMutation } from "../../api/useInvalidatingMutation";
import type {
  MonthResponse,
  MonthValue,
  Position,
  PositionInput,
  SummaryResponse,
} from "./types";

const netWorth = ["net-worth"] as const;

export const usePositions = () =>
  useQuery({
    queryKey: [...netWorth, "positions"],
    queryFn: () => allPages<Position>("/positions"),
  });

export const useSavePosition = () =>
  useInvalidatingMutation(
    netWorth,
    ({
      id,
      name,
      type,
      currency,
      archived,
      version,
    }: PositionInput & Partial<Position>) =>
      save<Position>("/positions", id, {
        name,
        type,
        currency,
        archived,
        version,
      }),
  );

export const useDeletePosition = () =>
  useInvalidatingMutation(netWorth, (id: string) =>
    api<void>(`/positions/${id}`, { method: "DELETE" }),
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
