package io.github.sidussoftware.financetracker.networth.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** One month of net worth; a pre-filled draft carries values but no CHF amounts or totals. */
public record MonthResponse(
    YearMonth month,
    LocalDate conversionDate,
    boolean prefilled,
    YearMonth prefilledFrom,
    List<MonthRow> rows,
    BigDecimal totalChf,
    BigDecimal previousTotalChf,
    BigDecimal deltaChf,
    BigDecimal deltaPercent) {}
