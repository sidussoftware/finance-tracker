import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, renderAt } from "../../test/render";
import { RatesAsOf } from "./RatesAsOf";

const fetchMock = vi.fn();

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

function withRatesAsOf(ratesAsOf: string | null) {
  fetchMock.mockResolvedValue(
    jsonResponse(200, { currencies: ["CHF", "EUR"], ratesAsOf }),
  );
  renderAt("/", <RatesAsOf />);
}

describe("RatesAsOf", () => {
  it("shows a recent date without a warning", async () => {
    withRatesAsOf("2026-12-18");
    expect(
      await screen.findByText("Cambi BCE al 18.12.2026"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Attenzione/)).not.toBeInTheDocument();
  });

  it("warns when the rates are more than 7 days old", async () => {
    withRatesAsOf("2026-12-12");
    expect(
      await screen.findByText(/Cambi BCE al 12.12.2026/),
    ).toHaveTextContent("Attenzione: Cambi BCE al 12.12.2026, non aggiornati");
  });

  it("warns when there are no rates yet", async () => {
    withRatesAsOf(null);
    expect(
      await screen.findByText(/Cambi BCE non ancora scaricati/),
    ).toHaveTextContent("Attenzione");
  });
});
