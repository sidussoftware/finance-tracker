export type TransactionType = "EXPENSE" | "INCOME";

export const TRANSACTION_TYPES: TransactionType[] = ["EXPENSE", "INCOME"];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  EXPENSE: "Uscita",
  INCOME: "Entrata",
};

/** For groups: "Uscite", "Entrate". */
export const TRANSACTION_TYPE_PLURALS: Record<TransactionType, string> = {
  EXPENSE: "Uscite",
  INCOME: "Entrate",
};

export type Category = {
  id: string;
  name: string;
  type: TransactionType;
  transactionCount: number;
};

export type Tag = { id: string; name: string; transactionCount: number };

export type Transaction = {
  id: string;
  bookingDate: string;
  type: TransactionType;
  amount: string;
  currency: string;
  amountChf: string;
  category: { id: string; name: string };
  tags: { id: string; name: string }[];
  note: string | null;
  version: number;
};

/** `tags` are names: the server creates the unknown ones. What is null, it asks for. */
export type TransactionInput = {
  bookingDate: string | null;
  amount: string | null;
  currency: string;
  categoryId: string | null;
  tags: string[];
  note: string | null;
};

export type TransactionFilter = {
  from?: string;
  to?: string;
  type?: TransactionType;
  categoryId?: string;
  tagId?: string;
};

type Totals = { incomeChf: string; expenseChf: string; balanceChf: string };

export type MonthlyReport = Totals & {
  year: number;
  months: (Totals & { month: string })[];
};

export type CategoryReport = {
  categories: { id: string; name: string; totalChf: string }[];
  totalChf: string;
};

export type TagReport = {
  tags: { id: string; name: string; incomeChf: string; expenseChf: string }[];
};

/** The colour of each type in every chart. */
export const TYPE_SERIES: Record<TransactionType, string> = {
  INCOME: "var(--series-1)",
  EXPENSE: "var(--series-2)",
};
