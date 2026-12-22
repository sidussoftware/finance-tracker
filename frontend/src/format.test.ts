import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentMonth,
  formatChf,
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
  formatSignedAmount,
  formatSignedChf,
  parseDecimal,
  shortMonth,
} from "./format";

afterEach(() => vi.useRealTimers());

describe("format", () => {
  it("formats CHF with Swiss grouping and 2 decimals", () => {
    expect(formatChf("12400.5")).toBe("12’400.50");
    expect(formatChf("0")).toBe("0.00");
  });

  it("formats numbers up to a number of decimals", () => {
    expect(formatNumber("45.0000000000", 10)).toBe("45");
    expect(formatNumber("1234.56789", 2)).toBe("1’234.57");
  });

  it("formats signed CHF with a true minus sign", () => {
    expect(formatSignedChf("350")).toBe("+350.00");
    expect(formatSignedChf("-35")).toBe("\u221235.00");
    expect(formatSignedChf("0")).toBe("0.00");
  });

  it("signs a transaction's amount by its type, with 2 to 4 decimals", () => {
    expect(formatSignedAmount("45.90", "EXPENSE")).toBe("\u221245.90");
    expect(formatSignedAmount("45.90", "INCOME")).toBe("+45.90");
    expect(formatSignedAmount("0.1234", "EXPENSE")).toBe("\u22120.1234");
  });

  it("formats percentages with a sign and one decimal", () => {
    expect(formatPercent("2.90")).toBe("+2.9%");
    expect(formatPercent("-1.25")).toBe("\u22121.3%");
  });

  it("formats dates and months", () => {
    expect(formatDate("2026-12-18")).toBe("18.12.2026");
    expect(formatMonth("2026-11")).toBe("Novembre 2026");
    expect(shortMonth("2026-10")).toBe("ott.");
  });

  it("gives the current month in Zurich", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T23:30:00Z")); // already December in Zurich
    expect(currentMonth()).toBe("2026-12");
  });

  it("parses decimals typed by a person", () => {
    expect(parseDecimal("12’400,50")).toBe("12400.50");
    expect(parseDecimal(" 12'400.5 ")).toBe("12400.5");
    expect(parseDecimal("1 000")).toBe("1000");
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("  ")).toBeNull();
    expect(parseDecimal("12a")).toBe("invalid");
    expect(parseDecimal("1.2.3")).toBe("invalid");
    expect(parseDecimal("-5")).toBe("-5");
  });
});
