import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { PositionsPage } from "./PositionsPage";

const fetchMock = vi.fn();

const ubs = {
  id: "p1",
  name: "UBS",
  type: "CONTO",
  entryMode: "TOTAL",
  currency: "CHF",
  archived: false,
  hasValues: true,
  version: 0,
};
const vwce = {
  id: "p2",
  name: "VWCE",
  type: "ETF",
  entryMode: "QUANTITY_PRICE",
  currency: "EUR",
  archived: true,
  hasValues: false,
  version: 3,
};

/** Answers GETs from fixtures; `write` answers everything else. */
function server(write: (url: string, init: RequestInit) => Response) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    if ((init.method ?? "GET") !== "GET")
      return Promise.resolve(write(url, init));
    if (url.startsWith("/api/v1/currencies"))
      return Promise.resolve(
        jsonResponse(200, {
          currencies: ["CHF", "EUR", "USD"],
          ratesAsOf: "2026-12-18",
        }),
      );
    return Promise.resolve(
      jsonResponse(200, {
        content: [ubs, vwce],
        page: { size: 100, number: 0, totalElements: 2, totalPages: 1 },
      }),
    );
  });
}

const positionGets = () =>
  fetchMock.mock.calls.filter(
    ([url, init]) =>
      url.startsWith("/api/v1/positions") && (init?.method ?? "GET") === "GET",
  ).length;

async function createApple() {
  const user = userEvent.setup();
  const form = screen.getByRole("form", { name: "Nuova posizione" });
  await user.type(within(form).getByLabelText("Nome"), "Apple");
  await user.selectOptions(within(form).getByLabelText("Tipo"), "Azioni");
  await screen.findByRole("option", { name: "USD" });
  await user.selectOptions(within(form).getByLabelText("Valuta"), "USD");
  await user.click(within(form).getByRole("button", { name: "Aggiungi" }));
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "XSRF-TOKEN=abc";
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("PositionsPage", () => {
  it("lists positions with type labels and status", async () => {
    server(() => jsonResponse(500));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    const row = (await screen.findByText("VWCE")).closest("tr")!;
    expect(within(row).getByText("ETF")).toBeInTheDocument();
    expect(within(row).getByText("Archiviata")).toBeInTheDocument();
    expect(
      within(row).getByRole("button", { name: "Ripristina VWCE" }),
    ).toBeInTheDocument();
    const ubsRow = screen.getByText("UBS").closest("tr")!;
    expect(within(ubsRow).getByText("Conto")).toBeInTheDocument();
    expect(within(ubsRow).getByText("Attiva")).toBeInTheDocument();
    expect(
      within(ubsRow).getByRole("button", { name: "Archivia UBS" }),
    ).toBeInTheDocument();
  });

  it("creates a position and refreshes the list", async () => {
    server(() => jsonResponse(201, { ...ubs, id: "p3", name: "Apple" }));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await createApple();
    await waitFor(() => expect(positionGets()).toBe(2));
    const post = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "POST",
    )!;
    expect(post[0]).toBe("/api/v1/positions");
    expect(JSON.parse(post[1].body)).toEqual({
      name: "Apple",
      type: "AZIONI",
      currency: "USD",
    });
  });

  it("shows a conflict's detail", async () => {
    server(() =>
      jsonResponse(409, {
        status: 409,
        detail: "Esiste già una posizione con questo nome.",
      }),
    );
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await createApple();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esiste già una posizione con questo nome.",
    );
  });

  it("shows field errors next to the field", async () => {
    server(() =>
      jsonResponse(400, {
        status: 400,
        detail: "Validation failed",
        errors: [{ field: "name", message: "Al massimo 100 caratteri." }],
      }),
    );
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await createApple();
    const form = screen.getByRole("form", { name: "Nuova posizione" });
    const name = within(form).getByLabelText("Nome");
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAccessibleDescription("Al massimo 100 caratteri.");
    expect(within(form).getByRole("alert")).toHaveTextContent(
      "Correggi i campi evidenziati.",
    );
  });

  it("locks type and currency of a position with values", async () => {
    server(() => jsonResponse(500));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Modifica UBS" }));
    const form = screen.getByRole("form", { name: "Modifica UBS" });
    expect(within(form).getByLabelText("Tipo")).toBeDisabled();
    expect(within(form).getByLabelText("Valuta")).toBeDisabled();
  });

  it("has no axe violations", async () => {
    server(() => jsonResponse(500));
    const { container } = renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    expect(await axe(container)).toHaveNoViolations();
  });
});
