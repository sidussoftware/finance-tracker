import type { Category, Tag, Transaction } from "./types";

/** Test data shared by the tests of this folder. */
export const spesa: Category = {
  id: "c1",
  name: "Spesa",
  type: "EXPENSE",
  transactionCount: 2,
};
export const viaggi: Category = {
  id: "c2",
  name: "Viaggi",
  type: "EXPENSE",
  transactionCount: 1,
};
export const stipendio: Category = {
  id: "c3",
  name: "Stipendio",
  type: "INCOME",
  transactionCount: 1,
};
export const grecia: Tag = { id: "t1", name: "Grecia", transactionCount: 1 };

export const groceries: Transaction = {
  id: "m1",
  bookingDate: "2026-11-02",
  type: "EXPENSE",
  amount: "45.90",
  currency: "EUR",
  amountChf: "42.69",
  category: { id: "c1", name: "Spesa" },
  tags: [{ id: "t1", name: "Grecia" }],
  note: "Pane e latte",
  version: 4,
};
export const salary: Transaction = {
  id: "m2",
  bookingDate: "2026-11-25",
  type: "INCOME",
  amount: "6200.00",
  currency: "CHF",
  amountChf: "6200.00",
  category: { id: "c3", name: "Stipendio" },
  tags: [],
  note: null,
  version: 0,
};

/** One page of a list, as the API answers it. */
export const pageOf = <T>(content: T[], number = 0, totalPages = 1) => ({
  content,
  page: { size: 50, number, totalElements: content.length, totalPages },
});
