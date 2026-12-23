import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
function server(
  write: (url: string, init: RequestInit) => Response | Promise<Response>,
  positions = () => [ubs, vwce],
) {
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
        content: positions(),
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
  await user.click(screen.getByRole("button", { name: "Nuova posizione" }));
  const dialog = screen.getByRole("dialog", { name: "Nuova posizione" });
  const form = within(dialog).getByRole("form", { name: "Nuova posizione" });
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
  it("groups positions by type", async () => {
    server(() => jsonResponse(500));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    const etf = await screen.findByRole("region", { name: "ETF" });
    const vwceRow = within(etf).getByRole("listitem");
    expect(vwceRow).toHaveTextContent("VWCE");
    expect(vwceRow).toHaveTextContent("EUR");
    expect(within(vwceRow).getByText("Archiviata")).toBeInTheDocument();
    expect(
      within(vwceRow).getByRole("button", { name: "Ripristina VWCE" }),
    ).toBeInTheDocument();
    const conto = screen.getByRole("region", { name: "Conto" });
    const ubsRow = within(conto).getByRole("listitem");
    expect(ubsRow).toHaveTextContent("UBS");
    expect(within(ubsRow).queryByText("Archiviata")).not.toBeInTheDocument();
    expect(
      within(ubsRow).getByRole("button", { name: "Archivia UBS" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Azioni" }),
    ).not.toBeInTheDocument();
  });

  it("reads every page of the positions", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        jsonResponse(200, {
          content: url.includes("page=1") ? [vwce] : [ubs],
          page: { size: 100, number: 0, totalElements: 101, totalPages: 2 },
        }),
      ),
    );
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    expect(await screen.findByText("VWCE")).toBeInTheDocument();
    expect(screen.getByText("UBS")).toBeInTheDocument();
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
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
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

  it("opens an empty form after a refused save", async () => {
    server(() => jsonResponse(409, { status: 409, detail: "Nome già usato." }));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await createApple();
    await screen.findByRole("alert");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Chiudi" }));
    await user.click(screen.getByRole("button", { name: "Nuova posizione" }));
    expect(screen.getByLabelText("Nome")).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("starts from the first field of the dialog", async () => {
    server(() => jsonResponse(500));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Nuova posizione" }));
    expect(screen.getByLabelText("Nome")).toHaveFocus();
  });

  it("stays open while saving, so a refusal is seen", async () => {
    let answer!: (response: Response) => void;
    server(() => new Promise((resolve) => (answer = resolve)));
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    await createApple();
    const dialog = screen.getByRole<HTMLDialogElement>("dialog");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Chiudi" })).toBeDisabled(),
    );
    expect(screen.getByRole("button", { name: "Annulla" })).toBeDisabled();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(dialog.open).toBe(true);
    // A second Escape closes the dialog without asking.
    dialog.close();
    expect(dialog.open).toBe(true);
    answer(jsonResponse(409, { status: 409, detail: "Nome già usato." }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Nome già usato.",
    );
    expect(screen.getByRole("button", { name: "Chiudi" })).toBeEnabled();
  });

  it("gives the focus back to a position that changed type", async () => {
    let type = "ETF";
    server(
      () => {
        type = "AZIONI";
        return jsonResponse(200, { ...vwce, type });
      },
      () => [ubs, { ...vwce, type }],
    );
    renderAt("/patrimonio/posizioni", <PositionsPage />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Modifica VWCE" }),
    );
    await user.selectOptions(screen.getByLabelText("Tipo"), "Azioni");
    await user.click(screen.getByRole("button", { name: "Salva" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const shares = screen.getByRole("region", { name: "Azioni" });
    expect(
      within(shares).getByRole("button", { name: "Modifica VWCE" }),
    ).toHaveFocus();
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
    const dialog = screen.getByRole("dialog", { name: "Modifica UBS" });
    const form = within(dialog).getByRole("form", { name: "Modifica UBS" });
    expect(within(form).getByLabelText("Tipo")).toBeDisabled();
    expect(within(form).getByLabelText("Valuta")).toBeDisabled();
  });

  it("has no axe violations", async () => {
    server(() => jsonResponse(500));
    const { container } = renderAt("/patrimonio/posizioni", <PositionsPage />);
    await screen.findByText("UBS");
    expect(await axe(container)).toHaveNoViolations();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Nuova posizione" }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
