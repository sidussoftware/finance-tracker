package io.github.sidussoftware.financetracker.networth.dto;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;

public record SummaryMonth(
    YearMonth month,
    BigDecimal totalChf,
    BigDecimal deltaChf,
    BigDecimal deltaPercent,
    List<TypeTotal> byType) {}
