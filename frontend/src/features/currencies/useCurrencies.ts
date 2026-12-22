import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

export type Currencies = { currencies: string[]; ratesAsOf: string | null };

export const useCurrencies = () =>
  useQuery({
    queryKey: ["currencies"],
    queryFn: () => api<Currencies>("/currencies"),
  });

/** The currencies to choose from; `current` stays even when the ECB no longer publishes it. */
export function useCurrencyOptions(current: string) {
  const currencies = useCurrencies().data?.currencies ?? [];
  return currencies.includes(current) ? currencies : [current, ...currencies];
}
