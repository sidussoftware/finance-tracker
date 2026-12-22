package io.github.sidussoftware.financetracker.transactions.dto;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;

/** The 12 months of a year and their total; expenses are positive, balance = income − expense. */
public record MonthlyReport(
    int year,
    List<Month> months,
    BigDecimal incomeChf,
    BigDecimal expenseChf,
    BigDecimal balanceChf) {

  public record Month(
      YearMonth month, BigDecimal incomeChf, BigDecimal expenseChf, BigDecimal balanceChf) {}
}
