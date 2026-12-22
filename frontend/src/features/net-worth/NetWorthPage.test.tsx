import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { jsonResponse, renderAt } from "../../test/render";
import { NetWorthPage } from "./NetWorthPage";
import type { MonthResponse, SummaryResponse } from "./types";

const fetchMock = vi.fn();

const summary: SummaryResponse = {
  months: [
    {
      month: "2026-10",
      totalChf: "16921.34",
      deltaChf: null,
      deltaPercent: null,
      byType: [
        { type: "CONTO", totalChf: "12050.00" },
        { type: "ETF", totalChf: "4871.34" },
      ],
    },
    {
      month: "2026-11",
      totalChf: "17346.67",
      deltaChf: "425.33",
      deltaPercent: "2.51",
      byType: [
        { type: "CONTO", totalChf: "12400.00" },
        { type: "ETF", totalChf: "4946.67" },
      ],
    },
  ],
};

function month(name: string, valueChf: string): MonthResponse {
  return {
    month: name,
    conversionDate: `${name}-28`,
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
        value: valueChf,
        valueChf,
        previousValueChf: null,
        deltaChf: null,
        deltaPercent: null,
      },
    ],
    totalChf: valueChf,
    previousTotalChf: null,
    deltaChf: null,
    deltaPercent: null,
  };
}

function server(body: SummaryResponse) {
  fetchMock.mockImplementation((url: string) => {
    const responses: Record<string, unknown> = {
      "/api/v1/net-worth/summary": body,
      "/api/v1/net-worth/months/2026-11": month("2026-11", "12400.00"),
      "/api/v1/net-worth/months/2026-10": month("2026-10", "12050.00"),
      "/api/v1/currencies": { currencies: ["CHF"], ratesAsOf: "2026-12-18" },
    };
    return Promise.resolve(jsonResponse(200, responses[url]));
  });
}

const renderPage = () => renderAt("/patrimonio", <NetWorthPage />);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
});

describe("NetWorthPage", () => {
  it("shows an empty state with the two links", async () => {
    server({ months: [] });
    renderPage();
    expect(
      await screen.findByText("Nessun mese inserito."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Inserisci mese" }),
    ).toHaveAttribute("href", "/patrimonio/2026-12");
    expect(screen.getByRole("link", { name: "Posizioni" })).toHaveAttribute(
      "href",
      "/patrimonio/posizioni",
    );
  });

  it("shows the latest total and its delta", async () => {
    server(summary);
    renderPage();
    const hero = await screen.findByRole("region", { name: "Totale" });
    expect(within(hero).getByText("17’346.67")).toBeInTheDocument();
    expect(hero).toHaveTextContent("+425.33 (+2.5%) vs ott.");
  });

  it("lists the composition by type in CHF and percent", async () => {
    server(summary);
    renderPage();
    const table = await screen.findByRole("table", {
      name: "Composizione per tipo, Novembre 2026",
    });
    const conto = within(table).getByText("Conto").closest("tr")!;
    expect(conto).toHaveTextContent("12’400.00");
    expect(conto).toHaveTextContent("71.5%");
    const etf = within(table).getByText("ETF").closest("tr")!;
    expect(etf).toHaveTextContent("28.5%");
  });

  it("shows the positions of the selected month", async () => {
    server(summary);
    renderPage();
    const positions = await screen.findByRole("table", {
      name: "Posizioni, Novembre 2026",
    });
    expect(await within(positions).findByText("12’400.00")).toBeInTheDocument();
    await userEvent
      .setup()
      .selectOptions(screen.getByLabelText("Mese"), "Ottobre 2026");
    const october = await screen.findByRole("table", {
      name: "Posizioni, Ottobre 2026",
    });
    expect(await within(october).findByText("12’050.00")).toBeInTheDocument();
  });

  it("lets the keyboard scroll the tables on narrow screens", async () => {
    server(summary);
    renderPage();
    await screen.findByRole("table", { name: "Posizioni, Novembre 2026" });
    for (const name of [
      "Composizione per tipo, Novembre 2026",
      "Posizioni, Novembre 2026",
      "Totale nel tempo",
      "Per tipo nel tempo",
    ]) {
      const region = screen.getByRole("region", { name, hidden: true });
      expect(region).toHaveAttribute("tabindex", "0");
      expect(
        within(region).getByRole("table", { name, hidden: true }),
      ).toBeInTheDocument();
    }
  });

  it("keeps the charts out of the tab order", async () => {
    server(summary);
    const { container } = renderPage();
    await screen.findByRole("table", { name: "Posizioni, Novembre 2026" });
    expect(
      container.querySelectorAll(".recharts-surface").length,
    ).toBeGreaterThan(0);
    const focusable = [
      ...container.querySelectorAll('[aria-hidden="true"] [tabindex]'),
    ]
      .filter((el) => el.getAttribute("tabindex") !== "-1")
      .map((el) => `${el.tagName}.${el.getAttribute("class")}`);
    expect(focusable).toEqual([]);
  });

  it("draws the charts with theme colours", async () => {
    server(summary);
    const { container } = renderPage();
    await screen.findByRole("table", { name: "Posizioni, Novembre 2026" });
    const charts = [...container.querySelectorAll(".recharts-surface")]
      .map((chart) => chart.outerHTML)
      .join("");
    expect(charts).toContain("var(--series-1)");
    expect(charts).not.toMatch(/(fill|stroke)="#/);
  });

  it("names the stacked areas at their end", async () => {
    server(summary);
    const { container } = renderPage();
    await screen.findByRole("table", { name: "Posizioni, Novembre 2026" });
    const labels = [...container.querySelectorAll(".end-label")].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(["Conto", "ETF"]);
  });

  it("has no axe violations", async () => {
    server(summary);
    const { container } = renderPage();
    await screen.findByRole("table", { name: "Posizioni, Novembre 2026" });
    await screen.findAllByText("UBS");
    expect(await axe(container)).toHaveNoViolations();
  });
});
