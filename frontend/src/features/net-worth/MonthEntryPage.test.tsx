import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { MonthEntryPage } from "./MonthEntryPage";
import type { MonthResponse } from "./types";

const fetchMock = vi.fn();

const november: MonthResponse = {
  month: "2026-11",
  conversionDate: "2026-11-30",
  prefilled: false,
  prefilledFrom: null,
  rows: [
    {
      positionId: "u",
      name: "UBS",
      type: "CONTO",
      entryMode: "TOTAL",
      currency: "CHF",
      archived: false,
      quantity: null,
      price: null,
      value: "12400.0000",
      valueChf: "12400.00",
      previousValueChf: "12050.00",
      deltaChf: "350.00",
      deltaPercent: "2.90",
    },
    {
      positionId: "v",
      name: "VWCE",
      type: "ETF",
      entryMode: "QUANTITY_PRICE",
      currency: "EUR",
      archived: false,
      quantity: "45.0000000000",
      price: "118.20000000",
      value: "5319.0000",
      valueChf: "4946.67",
      previousValueChf: null,
      deltaChf: null,
      deltaPercent: null,
    },
    {
      positionId: "a",
      name: "Apple",
      type: "AZIONI",
      entryMode: "QUANTITY_PRICE",
      currency: "USD",
      archived: false,
      quantity: null,
      price: null,
      value: null,
      valueChf: null,
      previousValueChf: null,
      deltaChf: null,
      deltaPercent: null,
    },
  ],
  totalChf: "17346.67",
  previousTotalChf: "16996.67",
  deltaChf: "350.00",
  deltaPercent: "2.06",
};

function server(month: MonthResponse, put = () => jsonResponse(200, month)) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    if (init.method === "PUT") return Promise.resolve(put());
    if (url === "/api/v1/currencies")
      return Promise.resolve(
        jsonResponse(200, { currencies: ["CHF"], ratesAsOf: "2026-12-18" }),
      );
    return Promise.resolve(jsonResponse(200, month));
  });
}

function renderMonth(month = "2026-11") {
  return renderAt(
    `/patrimonio/${month}`,
    <Routes>
      <Route path="/patrimonio/:month" element={<MonthEntryPage />} />
    </Routes>,
  );
}

const rowOf = (name: string) => screen.getByText(name).closest("tr")!;
const puts = () =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT");

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
  document.cookie = "XSRF-TOKEN=abc";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
});

describe("MonthEntryPage", () => {
  it("shows the month's rows, CHF values, deltas and total", async () => {
    server(november);
    renderMonth();
    expect(
      await screen.findByRole("heading", {
        name: "Patrimonio — Novembre 2026",
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("columnheader", { name: "Δ vs ott." }),
    ).toBeInTheDocument();
    const ubs = rowOf("UBS");
    expect(within(ubs).getByText("12’400.00")).toBeInTheDocument();
    expect(within(ubs).getByText("+350.00 (+2.9%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Valore UBS")).toHaveValue("12’400");
    expect(screen.getByLabelText("Quantità VWCE")).toHaveValue("45");
    expect(screen.getByLabelText("Prezzo VWCE")).toHaveValue("118.2");
    const total = rowOf("Totale");
    expect(within(total).getByText("17’346.67")).toBeInTheDocument();
    expect(
      screen.getByText("Il delta include l'effetto del cambio."),
    ).toBeInTheDocument();
  });

  it("says where pre-filled values come from", async () => {
    server({ ...november, prefilled: true, prefilledFrom: "2026-10" });
    renderMonth();
    expect(
      await screen.findByText(
        "Valori copiati da Ottobre 2026, aggiornali e salva",
      ),
    ).toBeInTheDocument();
  });

  it("computes quantity × price while typing", async () => {
    server(november);
    renderMonth();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Quantità Apple"), "45");
    await user.type(screen.getByLabelText("Prezzo Apple"), "118.20");
    expect(within(rowOf("Apple")).getByText("5’319.00")).toBeInTheDocument();
  });

  it("sends only rows with input, keeping zero", async () => {
    server(november);
    renderMonth();
    const user = userEvent.setup();
    const ubs = await screen.findByLabelText("Valore UBS");
    await user.clear(ubs);
    await user.type(ubs, "0");
    await user.click(screen.getByRole("button", { name: "Salva" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Mese salvato.",
    );
    const [url, init] = puts()[0];
    expect(url).toBe("/api/v1/net-worth/months/2026-11");
    expect(JSON.parse(init.body)).toEqual({
      values: [
        { positionId: "u", quantity: null, price: null, value: "0" },
        { positionId: "v", quantity: "45", price: "118.2", value: null },
      ],
    });
  });

  it("shows a server error on the row it belongs to", async () => {
    server(november, () =>
      jsonResponse(400, {
        status: 400,
        detail: "Validation failed",
        errors: [
          { field: "values[1].price", message: "Inserisci quantità e prezzo." },
        ],
      }),
    );
    renderMonth();
    const user = userEvent.setup();
    await user.clear(await screen.findByLabelText("Prezzo VWCE"));
    await user.click(screen.getByRole("button", { name: "Salva" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Prezzo VWCE")).toHaveAccessibleDescription(
        "Inserisci quantità e prezzo.",
      ),
    );
  });

  it("blocks an invalid number", async () => {
    server(november);
    renderMonth();
    const user = userEvent.setup();
    const ubs = await screen.findByLabelText("Valore UBS");
    await user.clear(ubs);
    await user.type(ubs, "12a");
    await user.click(screen.getByRole("button", { name: "Salva" }));
    expect(ubs).toHaveAccessibleDescription("Numero non valido.");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Correggi i campi evidenziati.",
    );
    expect(puts()).toHaveLength(0);
  });

  it("keeps working when the month gains a position", async () => {
    server(november);
    const { queryClient } = renderMonth();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Quantità Apple"), "3");
    const extra = { ...november.rows[0], positionId: "n", name: "Nuovo" };
    act(() =>
      queryClient.setQueryData(["net-worth", "months", "2026-11"], {
        ...november,
        rows: [...november.rows, extra],
      }),
    );
    expect(await screen.findByLabelText("Valore Nuovo")).toHaveValue("12’400");
    expect(screen.getByLabelText("Quantità Apple")).toHaveValue("3");
  });

  it("shows an error on a field without input on its row", async () => {
    server(november, () =>
      jsonResponse(400, {
        status: 400,
        detail: "Validation failed",
        errors: [
          { field: "values[0].positionId", message: "Posizione inesistente." },
        ],
      }),
    );
    renderMonth();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Salva" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Valore UBS")).toHaveAccessibleDescription(
        "Posizione inesistente.",
      ),
    );
  });

  it("links to the months before and after, and lets the picker be typed in", async () => {
    server(november);
    renderMonth();
    expect(
      await screen.findByRole("link", { name: "Mese precedente" }),
    ).toHaveAttribute("href", "/patrimonio/2026-10");
    expect(
      screen.getByRole("link", { name: "Mese successivo" }),
    ).toHaveAttribute("href", "/patrimonio/2026-12");
    const picker = screen.getByLabelText("Mese");
    fireEvent.change(picker, { target: { value: "" } });
    expect(picker).toHaveValue("");
  });

  it("rejects a future or malformed month", async () => {
    server(november);
    renderMonth("2027-01");
    expect(await screen.findByText("Mese non valido.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Vai al mese corrente" }),
    ).toHaveAttribute("href", "/patrimonio/2026-12");
  });

  it("has no axe violations", async () => {
    server(november);
    const { container } = renderMonth();
    await screen.findByText("UBS");
    expect(await axe(container)).toHaveNoViolations();
  });
});
