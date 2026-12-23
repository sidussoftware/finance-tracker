import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { allPages, api, type Page, save } from "../../api/client";
import { useInvalidatingMutation } from "../../api/useInvalidatingMutation";
import type {
  CategoryReport,
  MonthlyReport,
  TagReport,
  Category,
  Tag,
  Transaction,
  TransactionFilter,
  TransactionInput,
  TransactionType,
} from "./types";

/** Every change can touch the list, the counts and the reports: all are read again. */
const transactions = ["transactions"] as const;

export const useCategories = () =>
  useQuery({
    queryKey: [...transactions, "categories"],
    queryFn: () => allPages<Category>("/categories"),
  });

export const useSaveCategory = () =>
  useInvalidatingMutation(
    transactions,
    ({ id, ...body }: { id?: string; name: string; type: TransactionType }) =>
      save<Category>("/categories", id, body),
  );

export const useDeleteCategory = () =>
  useInvalidatingMutation(transactions, (id: string) =>
    api<void>(`/categories/${id}`, { method: "DELETE" }),
  );

export const useTags = () =>
  useQuery({
    queryKey: [...transactions, "tags"],
    queryFn: () => allPages<Tag>("/tags"),
  });

export const useSaveTag = () =>
  useInvalidatingMutation(
    transactions,
    ({ id, ...body }: { id?: string; name: string }) =>
      save<Tag>("/tags", id, body),
  );

export const useDeleteTag = () =>
  useInvalidatingMutation(transactions, (id: string) =>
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
    transactions,
    ({ id, ...body }: TransactionInput & { id?: string; version?: number }) =>
      save<Transaction>("/transactions", id, body),
  );

export const useDeleteTransaction = () =>
  useInvalidatingMutation(transactions, (id: string) =>
    api<void>(`/transactions/${id}`, { method: "DELETE" }),
  );

const useReport = <T>(path: string, params: Record<string, string>) =>
  useQuery({
    queryKey: [...transactions, "reports", path, params],
    queryFn: () => {
      const query = new URLSearchParams(params).toString();
      return api<T>(`/transaction-reports/${path}${query && `?${query}`}`);
    },
    enabled: !isInverted(params),
  });

/** A period without the dates that are not set. */
const period = (from: string, to: string) => ({
  ...(from && { from }),
  ...(to && { to }),
});

export const useMonthlyReport = (year: number) =>
  useReport<MonthlyReport>("monthly", { year: String(year) });

export const useCategoryReport = (
  type: TransactionType,
  from: string,
  to: string,
) => useReport<CategoryReport>("by-category", { type, ...period(from, to) });

export const useTagReport = (from: string, to: string) =>
  useReport<TagReport>("by-tag", period(from, to));
