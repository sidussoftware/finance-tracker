export type PositionType =
  | "CONTO"
  | "ETF"
  | "AZIONI"
  | "FONDI"
  | "CRYPTO"
  | "PREVIDENZA_3A"
  | "CASSA_PENSIONE"
  | "IMMOBILI"
  | "ALTRO";

export type EntryMode = "TOTAL" | "QUANTITY_PRICE";

/** In the order the spec lists them, which is also the server's sort order. */
export const TYPE_LABELS: Record<PositionType, string> = {
  CONTO: "Conto",
  ETF: "ETF",
  AZIONI: "Azioni",
  FONDI: "Fondi",
  CRYPTO: "Crypto",
  PREVIDENZA_3A: "Previdenza 3a",
  CASSA_PENSIONE: "Cassa pensione",
  IMMOBILI: "Immobili",
  ALTRO: "Altro",
};

export const POSITION_TYPES = Object.keys(TYPE_LABELS) as PositionType[];

export type Position = {
  id: string;
  name: string;
  type: PositionType;
  entryMode: EntryMode;
  currency: string;
  archived: boolean;
  hasValues: boolean;
  version: number;
};

export type Page<T> = {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
};

export type PositionInput = {
  name: string;
  type: PositionType;
  currency: string;
};

export type MonthRow = {
  positionId: string;
  name: string;
  type: PositionType;
  entryMode: EntryMode;
  currency: string;
  archived: boolean;
  quantity: string | null;
  price: string | null;
  value: string | null;
  valueChf: string | null;
  previousValueChf: string | null;
  deltaChf: string | null;
  deltaPercent: string | null;
};

export type MonthResponse = {
  month: string;
  conversionDate: string;
  prefilled: boolean;
  prefilledFrom: string | null;
  rows: MonthRow[];
  totalChf: string | null;
  previousTotalChf: string | null;
  deltaChf: string | null;
  deltaPercent: string | null;
};

export type MonthValue = {
  positionId: string;
  quantity: string | null;
  price: string | null;
  value: string | null;
};

export type TypeTotal = { type: PositionType; totalChf: string };

export type SummaryMonth = {
  month: string;
  totalChf: string;
  deltaChf: string | null;
  deltaPercent: string | null;
  byType: TypeTotal[];
};

export type SummaryResponse = { months: SummaryMonth[] };
