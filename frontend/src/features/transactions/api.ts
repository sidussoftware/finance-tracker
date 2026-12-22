import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { allPages, api, type Page } from "../../api/client";
import type {
  Category,
  Tag,
  Transaction,
  TransactionFilter,
  TransactionInput,
  TransactionType,
} from "./types";

const transactions = ["transactions"] as const;

/** Every change can touch the list, the counts and the reports: all are read again. */
function useInvalidatingMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transactions }),
  });
}

/** POST without an id, PUT with it. */
const save = <R>(path: string, id: string | undefined, body: unknown) =>
  api<R>(id ? `${path}/${id}` : path, {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(body),
  });

export const useCategories = () =>
  useQuery({
    queryKey: [...transactions, "categories"],
    queryFn: () => allPages<Category>("/categories"),
  });

export const useSaveCategory = () =>
  useInvalidatingMutation(
    ({ id, ...body }: { id?: string; name: string; type: TransactionType }) =>
      save<Category>("/categories", id, body),
  );

export const useDeleteCategory = () =>
  useInvalidatingMutation((id: string) =>
    api<void>(`/categories/${id}`, { method: "DELETE" }),
  );

export const useTags = () =>
  useQuery({
    queryKey: [...transactions, "tags"],
    queryFn: () => allPages<Tag>("/tags"),
  });

export const useSaveTag = () =>
  useInvalidatingMutation(({ id, ...body }: { id?: string; name: string }) =>
    save<Tag>("/tags", id, body),
  );

export const useDeleteTag = () =>
  useInvalidatingMutation((id: string) =>
    api<void>(`/tags/${id}`, { method: "DELETE" }),
  );

/** From after to: the server would refuse it, so nothing is asked. */
export const isInverted = ({ from, to }: { from?: string; to?: string }) =>
  !!from && !!to && from > to;

export const useTransactions = (filter: TransactionFilter, page: number) =>
  useQuery({
    queryKey: [...transactions, "list", filter, page],
    queryFn: () =>
      api<Page<Transaction>>(
        `/transactions?${new URLSearchParams({ ...filter, page: String(page) })}`,
      ),
    enabled: !isInverted(filter),
    placeholderData: keepPreviousData,
  });

export const useSaveTransaction = () =>
  useInvalidatingMutation(
    ({ id, ...body }: TransactionInput & { id?: string; version?: number }) =>
      save<Transaction>("/transactions", id, body),
  );

export const useDeleteTransaction = () =>
  useInvalidatingMutation((id: string) =>
    api<void>(`/transactions/${id}`, { method: "DELETE" }),
  );
