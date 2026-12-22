import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import {
  grecia,
  groceries,
  pageOf,
  salary,
  spesa,
  stipendio,
  viaggi,
} from "./fixtures";
import { TransactionsPage } from "./TransactionsPage";

const fetchMock = vi.fn();
const confirmMock = vi.fn();

function server(
  list: (query: URLSearchParams) => unknown = () => pageOf([salary, groceries]),
) {
  fetchMock.mockImplementation((url: string, init: RequestInit = {}) => {
    if ((init.method ?? "GET") !== "GET")
      return Promise.resolve(jsonResponse(204));
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const body = {
      "/api/v1/currencies": () => ({
        currencies: ["CHF", "EUR"],
        ratesAsOf: "2026-12-18",
      }),
      "/api/v1/categories": () => pageOf([spesa, stipendio, viaggi]),
      "/api/v1/tags": () => pageOf([grecia]),
      "/api/v1/transactions": () => list(searchParams),
    }[pathname]!();
    return Promise.resolve(body).then((json) => jsonResponse(200, json));
  });
}

/** The query strings of the list requests, in order. */
const lists = () =>
  fetchMock.mock.calls
    .map(([url]) => url as string)
    .filter((url) => url.startsWith("/api/v1/transactions?"))
    .map((url) => url.split("?")[1]);

function Url() {
  return <output data-testid="url">{useLocation().search}</output>;
}

function open(path = "/movimenti") {
  const { container } = renderAt(
    path,
    <>
      <main>
        <TransactionsPage />
      </main>
      <Url />
    </>,
  );
  return Object.assign(userEvent.setup(), { container });
}

const rows = async () =>
  within(await screen.findByRole("list", { name: "Movimenti" })).getAllByRole(
    "listitem",
  );

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("confirm", confirmMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  confirmMock.mockReset();
});

describe("TransactionsPage", () => {
  it("shows each transaction with sign and type", async () => {
    server();
    open();
    const [income, expense] = await rows();
    for (const text of [
      "02.11.2026",
      "Uscita",
      "Spesa",
      "Grecia",
      "Pane e latte",
      "\u221245.90 EUR",
      "42.69 CHF",
    ])
      expect(expense).toHaveTextContent(text);
    expect(income).toHaveTextContent("Entrata");
    expect(income).toHaveTextContent("+6’200.00 CHF");
    expect(within(income).getAllByText(/CHF/)).toHaveLength(1);
    expect(lists()).toEqual(["page=0"]);
  });

  it("filters through the URL", async () => {
    server((query) =>
      pageOf(
        [groceries],
        Number(query.get("page")),
        query.has("tagId") ? 1 : 3,
      ),
    );
    const user = open("/movimenti?page=2");
    await rows();
    await screen.findByRole("option", { name: "Viaggi" });
    await user.selectOptions(screen.getByLabelText("Categoria"), "Viaggi");
    await waitFor(() =>
      expect(lists()).toEqual(["page=2", "categoryId=c2&page=0"]),
    );
    expect(screen.getByTestId("url")).toHaveTextContent("?categoryId=c2");
  });

  it("reads the filters from the URL", async () => {
    server();
    open("/movimenti?type=INCOME&tagId=t1&from=2026-11-01");
    await rows();
    expect(lists()).toEqual(["from=2026-11-01&type=INCOME&tagId=t1&page=0"]);
    expect(screen.getByLabelText("Tipo")).toHaveValue("INCOME");
    expect(screen.getByLabelText("Dal")).toHaveValue("2026-11-01");
    await screen.findByRole("option", { name: "Grecia" });
    expect(screen.getByLabelText("Etichetta")).toHaveValue("t1");
  });

  it("ignores what is not a type or a page in the URL", async () => {
    server();
    open("/movimenti?type=boh&page=2147483647");
    await rows();
    expect(lists()).toEqual(["page=0"]);
  });

  it("changing the type clears the category filter", async () => {
    server();
    const user = open("/movimenti?categoryId=c1");
    await rows();
    await user.selectOptions(screen.getByLabelText("Tipo"), "Entrate");
    await waitFor(() => expect(lists().at(-1)).toBe("type=INCOME&page=0"));
    const category = screen.getByLabelText("Categoria");
    expect(
      within(category).queryByRole("option", { name: "Spesa" }),
    ).not.toBeInTheDocument();
  });

  it("asks nothing for an inverted period", async () => {
    server();
    open("/movimenti?from=2026-12-01");
    await rows();
    fireEvent.change(screen.getByLabelText("Al"), {
      target: { value: "2026-11-30" },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Intervallo non valido.",
    );
    expect(screen.queryByRole("list", { name: "Movimenti" })).toBeNull();
    expect(lists()).toHaveLength(1);
  });

  it("pages", async () => {
    server((query) => pageOf([groceries], Number(query.get("page")), 3));
    const user = open();
    expect(await screen.findByText("Pagina 1 di 3")).toBeInTheDocument();
    const previous = screen.getByRole("button", { name: "Precedente" });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    await user.click(previous);
    await user.click(screen.getByRole("button", { name: "Successiva" }));
    expect(await screen.findByText("Pagina 2 di 3")).toBeInTheDocument();
    expect(lists()).toEqual(["page=0", "page=1"]);
    expect(screen.getByTestId("url")).toHaveTextContent("?page=1");
  });

  it("keeps the focus on the button that reached the last page", async () => {
    server((query) => pageOf([groceries], Number(query.get("page")), 2));
    const user = open();
    await screen.findByText("Pagina 1 di 2");
    const next = screen.getByRole("button", { name: "Successiva" });
    await user.click(next);
    await screen.findByText("Pagina 2 di 2");
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toBeEnabled();
    await user.click(next);
    expect(lists()).toEqual(["page=0", "page=1"]);
  });

  it("limits the date filters to years of four digits", async () => {
    server();
    open();
    await rows();
    for (const name of ["Dal", "Al"]) {
      expect(screen.getByLabelText(name)).toHaveAttribute("min", "1999-01-01");
      expect(screen.getByLabelText(name)).toHaveAttribute("max", "9999-12-31");
    }
  });

  it("gives the focus to the next row after a delete, or to the title", async () => {
    let left = [salary, groceries];
    server(() => pageOf(left));
    confirmMock.mockReturnValue(true);
    const user = open();
    await rows();
    left = [groceries];
    await user.click(
      screen.getByRole("button", { name: /^Elimina .*Stipendio/ }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /^Modifica .*Spesa/ }),
      ).toHaveFocus(),
    );
    expect(await rows()).toHaveLength(1);
    left = [];
    await user.click(screen.getByRole("button", { name: /^Elimina .*Spesa/ }));
    await screen.findByText("Nessun movimento.");
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Movimenti" })).toHaveFocus(),
    );
  });

  it("goes back when the page no longer exists", async () => {
    server((query) =>
      query.get("page") === "1" ? pageOf([], 1, 1) : pageOf([groceries]),
    );
    open("/movimenti?page=1");
    expect(await rows()).toHaveLength(1);
    expect(lists()).toEqual(["page=1", "page=0"]);
    expect(screen.queryByText(/Nessun movimento/)).not.toBeInTheDocument();
  });

  it("reads again a page that was empty before", async () => {
    let filled = false;
    server((query) =>
      query.get("page") === "0"
        ? pageOf([groceries], 0, 2)
        : pageOf(filled ? [salary] : [], 1, filled ? 2 : 1),
    );
    const user = open("/movimenti?page=1");
    await rows();
    filled = true;
    await user.click(screen.getByRole("button", { name: "Successiva" }));
    expect(await screen.findByText("Pagina 2 di 2")).toBeInTheDocument();
    expect(await screen.findByText(/6’200.00 CHF/)).toBeInTheDocument();
    expect(lists()).toEqual(["page=1", "page=0", "page=1"]);
  });

  it("does not call the app empty while it is still asking", async () => {
    let answer!: (page: unknown) => void;
    server((query) =>
      query.has("type")
        ? pageOf([], 0, 0)
        : new Promise((resolve) => (answer = resolve)),
    );
    const user = open("/movimenti?type=INCOME");
    await screen.findByText("Nessun movimento con questi filtri.");
    await user.click(screen.getByRole("button", { name: "Togli i filtri" }));
    expect(await screen.findByText("Caricamento…")).toBeInTheDocument();
    expect(screen.queryByText(/Nessun movimento/)).not.toBeInTheDocument();
    answer(pageOf([groceries]));
    expect(await rows()).toHaveLength(1);
  });

  it("asks before deleting", async () => {
    server();
    const user = open();
    await rows();
    const name = "Elimina il movimento del 02.11.2026 (Spesa, \u221245.90 EUR)";
    confirmMock.mockReturnValueOnce(false).mockReturnValueOnce(true);
    const deletes = () =>
      fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE");
    await user.click(screen.getByRole("button", { name }));
    expect(confirmMock).toHaveBeenCalledWith(
      "Eliminare il movimento del 02.11.2026 (Spesa, \u221245.90 EUR)?",
    );
    expect(deletes()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(deletes()).toHaveLength(1));
    expect(deletes()[0][0]).toBe("/api/v1/transactions/m1");
    await waitFor(() => expect(lists()).toHaveLength(2));
  });

  it("tells an empty app from an empty filter", async () => {
    server(() => pageOf([], 0, 0));
    const user = open("/movimenti?type=INCOME");
    expect(
      await screen.findByText("Nessun movimento con questi filtri."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Togli i filtri" }));
    expect(await screen.findByText("Nessun movimento.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Movimenti" })).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: "Togli i filtri" }),
    ).not.toBeInTheDocument();
  });

  it("opens the form to add and to edit", async () => {
    server();
    const user = open();
    await rows();
    await user.click(screen.getByRole("button", { name: "Nuovo movimento" }));
    expect(screen.getByRole("radio", { name: "Uscita" })).toHaveFocus();
    expect(await axe(user.container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Annulla" }));
    await user.click(
      screen.getByRole("button", {
        name: "Modifica il movimento del 25.11.2026 (Stipendio, +6’200.00 CHF)",
      }),
    );
    expect(screen.getByLabelText("Importo")).toHaveValue("6200.00");
    expect(screen.getByRole("radio", { name: "Entrata" })).toHaveFocus();
  });

  it("has no axe violations", async () => {
    server();
    const user = open();
    await rows();
    expect(await axe(user.container)).toHaveNoViolations();
  });
});
