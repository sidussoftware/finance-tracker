import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { ReportPage } from "./ReportPage";
import type { CategoryReport, MonthlyReport, TagReport } from "./types";

const fetchMock = vi.fn();

/** The transactions of the backend's TransactionReportIT. */
function monthly(year: number): MonthlyReport {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `${year}-${String(i + 1).padStart(2, "0")}`,
    incomeChf: "0.00",
    expenseChf: "0.00",
    balanceChf: "0.00",
  }));
  if (year !== 2026)
    return {
      year,
      months,
      incomeChf: "0.00",
      expenseChf: "0.00",
      balanceChf: "0.00",
    };
  Object.assign(months[10], {
    incomeChf: "5000.00",
    expenseChf: "186.00",
    balanceChf: "4814.00",
  });
  Object.assign(months[11], {
    incomeChf: "50.00",
    expenseChf: "190.00",
    balanceChf: "-140.00",
  });
  return {
    year,
    months,
    incomeChf: "5050.00",
    expenseChf: "376.00",
    balanceChf: "4674.00",
  };
}
const expenses: CategoryReport = {
  categories: [
    { id: "c2", name: "Viaggi", totalChf: "283.00" },
    { id: "c1", name: "Spesa", totalChf: "93.00" },
  ],
  totalChf: "376.00",
};
const incomes: CategoryReport = {
  categories: [{ id: "c3", name: "Stipendio", totalChf: "5000.00" }],
  totalChf: "5000.00",
};
const tags: TagReport = {
  tags: [
    { id: "t1", name: "Grecia", incomeChf: "50.00", expenseChf: "283.00" },
    { id: "t2", name: "Estate", incomeChf: "0.00", expenseChf: "190.00" },
  ],
};

function server(
  byTag: () => Response = () => jsonResponse(200, tags),
  empty = false,
) {
  fetchMock.mockImplementation((url: string) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const answer = {
      "/api/v1/currencies": () =>
        jsonResponse(200, { currencies: ["CHF"], ratesAsOf: "2026-12-09" }),
      "/api/v1/transaction-reports/monthly": () =>
        jsonResponse(200, monthly(Number(searchParams.get("year")))),
      "/api/v1/transaction-reports/by-category": () =>
        jsonResponse(
          200,
          empty
            ? { categories: [], totalChf: "0.00" }
            : searchParams.get("type") === "INCOME"
              ? incomes
              : expenses,
        ),
      "/api/v1/transaction-reports/by-tag": byTag,
    }[pathname]!;
    return Promise.resolve(answer());
  });
}

/** The requests of one report, in order: what follows its path. */
const requests = (report: string) =>
  fetchMock.mock.calls
    .map(([url]) => (url as string).split(`/transaction-reports/${report}`)[1])
    .filter((query) => query !== undefined);

const region = (name: string) => screen.getByRole("region", { name });

async function open() {
  const { container } = renderAt("/movimenti/report", <ReportPage />);
  await waitFor(() =>
    expect(screen.queryByText("Caricamento…")).not.toBeInTheDocument(),
  );
  return Object.assign(userEvent.setup(), { container });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T09:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const MONTHLY = "Entrate e uscite per mese";
const BY_CATEGORY = "Per categoria";
const BY_TAG = "Per etichetta";

describe("ReportPage", () => {
  it("shows the year by month", async () => {
    server();
    const user = await open();
    await user.click(within(region(MONTHLY)).getByText("Tabella"));
    const rows = within(
      screen.getByRole("table", { name: "Entrate e uscite 2026" }),
    ).getAllByRole("row");
    expect(rows).toHaveLength(14);
    expect(rows[12]).toHaveTextContent("Dicembre 202650.00190.00\u2212140.00");
    expect(rows[13]).toHaveTextContent("Totale5’050.00376.00+4’674.00");
    expect(requests("monthly")).toEqual(["?year=2026"]);
  });

  it("changes year", async () => {
    server();
    const user = await open();
    const next = screen.getByRole("button", { name: "Anno successivo" });
    expect(next).toHaveAttribute("aria-disabled", "true");
    await user.click(next);
    expect(requests("monthly")).toEqual(["?year=2026"]);
    await user.click(screen.getByRole("button", { name: "Anno precedente" }));
    expect(
      await screen.findByText("Nessun movimento nel 2025."),
    ).toBeInTheDocument();
    expect(next).toHaveAttribute("aria-disabled", "false");
    expect(requests("monthly").at(-1)).toBe("?year=2025");
    expect(requests("by-category").at(-1)).toBe(
      "?type=EXPENSE&from=2025-01-01&to=2025-12-31",
    );
    expect(requests("by-tag")).toHaveLength(1);
  });

  it("shows categories of the period", async () => {
    server();
    const user = await open();
    const card = within(region(BY_CATEGORY));
    const table = within(
      card.getByRole("table", { name: "Uscite per categoria" }),
    );
    expect(table.getAllByRole("row").map((row) => row.textContent)).toEqual([
      "CategoriaCHFQuota",
      "Viaggi283.0075.3%",
      "Spesa93.0024.7%",
      "Totale376.00100%",
    ]);
    expect(card.getByLabelText("Dal")).toHaveValue("2026-01-01");
    expect(card.getByLabelText("Al")).toHaveValue("2026-12-31");
    await user.selectOptions(card.getByLabelText("Tipo"), "Entrate");
    expect(
      await card.findByRole("rowheader", { name: "Stipendio" }),
    ).toBeInTheDocument();
    expect(requests("by-category")).toEqual([
      "?type=EXPENSE&from=2026-01-01&to=2026-12-31",
      "?type=INCOME&from=2026-01-01&to=2026-12-31",
    ]);
  });

  it("shows tags over all time by default", async () => {
    server();
    await open();
    const card = within(region(BY_TAG));
    expect(card.getAllByRole("row").map((row) => row.textContent)).toEqual([
      "EtichettaEntrate CHFUscite CHF",
      "Grecia50.00283.00",
      "Estate0.00190.00",
    ]);
    expect(
      card.getByText(
        "Un movimento con più etichette conta in ognuna: la somma non è il totale.",
      ),
    ).toBeInTheDocument();
    expect(requests("by-tag")).toEqual([""]);
    fireEvent.change(card.getByLabelText("Dal"), {
      target: { value: "2026-12-01" },
    });
    await waitFor(() =>
      expect(requests("by-tag")).toEqual(["", "?from=2026-12-01"]),
    );
  });

  it.each([
    [BY_CATEGORY, "by-category"],
    [BY_TAG, "by-tag"],
  ])("asks nothing for an inverted period: %s", async (name, report) => {
    server();
    await open();
    const card = within(region(name));
    fireEvent.change(card.getByLabelText("Al"), { target: { value: "" } });
    fireEvent.change(card.getByLabelText("Dal"), {
      target: { value: "2026-12-01" },
    });
    await waitFor(() =>
      expect(requests(report).at(-1)).toContain("from=2026-12-01"),
    );
    const before = requests(report).length;
    fireEvent.change(card.getByLabelText("Al"), {
      target: { value: "2026-11-30" },
    });
    expect(await card.findByRole("alert")).toHaveTextContent(
      "Intervallo non valido.",
    );
    expect(card.queryByRole("table")).not.toBeInTheDocument();
    expect(requests(report)).toHaveLength(before);
  });

  it("says when a period has nothing", async () => {
    server(() => jsonResponse(200, { tags: [] }), true);
    await open();
    for (const name of [BY_CATEGORY, BY_TAG])
      expect(
        within(region(name)).getByText("Nessun movimento in questo periodo."),
      ).toBeInTheDocument();
  });

  it("each report fails on its own", async () => {
    server(() => jsonResponse(500));
    await open();
    expect(within(region(BY_TAG)).getByRole("alert")).toHaveTextContent(
      "Impossibile caricare il report.",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(within(region(BY_CATEGORY)).getByRole("table")).toBeInTheDocument();
    expect(within(region(MONTHLY)).getAllByText("5’050.00")).not.toHaveLength(
      0,
    );
  });

  it("has no axe violations", async () => {
    server();
    const user = await open();
    expect(await axe(user.container)).toHaveNoViolations();
  });
});
