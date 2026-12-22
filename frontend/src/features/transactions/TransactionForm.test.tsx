import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { today } from "../../format";
import { jsonResponse, renderAt } from "../../test/render";
import {
  grecia,
  groceries,
  pageOf,
  spesa,
  stipendio,
  viaggi,
} from "./fixtures";
import { TransactionForm } from "./TransactionForm";
import type { Transaction } from "./types";

const fetchMock = vi.fn();
const onDone = vi.fn();

function server(save: () => Response = () => jsonResponse(200, groceries)) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    if ((init.method ?? "GET") !== "GET") return Promise.resolve(save());
    if (url.startsWith("/api/v1/currencies"))
      return Promise.resolve(
        jsonResponse(200, {
          currencies: ["CHF", "EUR", "USD"],
          ratesAsOf: "2026-12-18",
        }),
      );
    return Promise.resolve(
      jsonResponse(
        200,
        url.startsWith("/api/v1/categories")
          ? pageOf([spesa, stipendio, viaggi])
          : pageOf([grecia]),
      ),
    );
  });
}

const writes = () =>
  fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? "GET") !== "GET")
    .map(([url, init]) => [init.method, url, JSON.parse(init.body)]);

async function open(initial?: Transaction) {
  renderAt("/movimenti", <TransactionForm initial={initial} onDone={onDone} />);
  await screen.findByRole("option", { name: "USD" });
  await screen.findByRole("option", {
    name: initial?.type === "INCOME" ? "Stipendio" : "Viaggi",
  });
  return userEvent.setup();
}

/** Fills what is required. */
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Importo"), "10");
  await user.selectOptions(screen.getByLabelText("Categoria"), "Spesa");
}

const save = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Salva" }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  server();
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  onDone.mockReset();
});

describe("TransactionForm", () => {
  it("starts as an expense of today in CHF", async () => {
    await open();
    expect(screen.getByRole("radio", { name: "Uscita" })).toBeChecked();
    expect(screen.getByLabelText("Valuta")).toHaveValue("CHF");
    const date = screen.getByLabelText("Data");
    expect(date).toHaveValue(today());
    expect(date).toHaveAttribute("min", "1999-01-01");
    expect(date).toHaveAttribute("max", today());
  });

  it("offers only the categories of the type", async () => {
    const user = await open();
    const category = screen.getByLabelText("Categoria");
    const names = () =>
      within(category)
        .getAllByRole("option")
        .map((option) => option.textContent);
    expect(names()).toEqual(["Scegli…", "Spesa", "Viaggi"]);
    await user.selectOptions(category, "Viaggi");
    await user.click(screen.getByRole("radio", { name: "Entrata" }));
    expect(category).toHaveValue("");
    expect(names()).toEqual(["Scegli…", "Stipendio"]);
  });

  it("sends what was typed", async () => {
    const user = await open();
    await user.type(screen.getByLabelText("Importo"), "1’234,50");
    await user.selectOptions(screen.getByLabelText("Valuta"), "EUR");
    await user.selectOptions(screen.getByLabelText("Categoria"), "Viaggi");
    await save(user);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      [
        "POST",
        "/api/v1/transactions",
        {
          bookingDate: today(),
          amount: "1234.50",
          currency: "EUR",
          categoryId: "c2",
          tags: [],
          note: null,
        },
      ],
    ]);
  });

  it("shows a wrong amount without a request", async () => {
    const user = await open();
    await user.type(screen.getByLabelText("Importo"), "12a");
    await save(user);
    expect(screen.getByLabelText("Importo")).toHaveAccessibleDescription(
      "Importo non valido.",
    );
    expect(writes()).toEqual([]);
  });

  it("adds and removes tags", async () => {
    const user = await open();
    const field = screen.getByLabelText("Etichette");
    await user.type(field, " Grecia {Enter}");
    expect(field).toHaveValue("");
    await user.type(field, "Estate");
    await user.click(
      screen.getByRole("button", { name: "Aggiungi etichetta" }),
    );
    await user.type(field, "grecia{Enter}");
    const added = () =>
      screen
        .getAllByRole("button", { name: /^Togli/ })
        .map((button) => button.getAttribute("aria-label"));
    expect(added()).toEqual(["Togli Grecia", "Togli Estate"]);
    await user.click(screen.getByRole("button", { name: "Togli Grecia" }));
    expect(added()).toEqual(["Togli Estate"]);
    expect(field).toHaveFocus();
    expect(writes()).toEqual([]);
  });

  it("saves the tag still in the field", async () => {
    const user = await open();
    await fill(user);
    await user.type(screen.getByLabelText("Etichette"), "Grecia{Enter}Estate");
    await save(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0][2].tags).toEqual(["Grecia", "Estate"]);
  });

  it("shows server errors on their fields", async () => {
    const message =
      "Nessun cambio BCE per USD nei 14 giorni prima di questa data.";
    server(() =>
      jsonResponse(400, {
        status: 400,
        errors: [{ field: "currency", message }],
      }),
    );
    const user = await open();
    await fill(user);
    await save(user);
    await waitFor(() =>
      expect(screen.getByLabelText("Valuta")).toHaveAccessibleDescription(
        message,
      ),
    );
    expect(onDone).not.toHaveBeenCalled();
  });

  it("offers the old currency again after another one was tried", async () => {
    const user = await open({ ...groceries, currency: "RUB" });
    const currency = screen.getByLabelText("Valuta");
    await user.selectOptions(currency, "EUR");
    await user.selectOptions(currency, "RUB");
    expect(currency).toHaveValue("RUB");
  });

  it("edit keeps a currency not in the list", async () => {
    const user = await open({ ...groceries, currency: "RUB" });
    expect(screen.getByLabelText("Valuta")).toHaveValue("RUB");
    expect(screen.getByLabelText("Categoria")).toHaveValue("c1");
    await user.clear(screen.getByLabelText("Nota"));
    await save(user);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(writes()).toEqual([
      [
        "PUT",
        "/api/v1/transactions/m1",
        {
          bookingDate: "2026-11-02",
          amount: "45.90",
          currency: "RUB",
          categoryId: "c1",
          tags: ["Grecia"],
          note: null,
          version: 4,
        },
      ],
    ]);
  });
});
