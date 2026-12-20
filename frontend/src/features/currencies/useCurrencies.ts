import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

export type Currencies = { currencies: string[]; ratesAsOf: string | null };

export const useCurrencies = () =>
  useQuery({
    queryKey: ["currencies"],
    queryFn: () => api<Currencies>("/currencies"),
  });
