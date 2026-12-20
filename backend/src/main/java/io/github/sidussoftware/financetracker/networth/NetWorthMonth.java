package io.github.sidussoftware.financetracker.networth;

import io.github.sidussoftware.financetracker.config.BadRequestException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;

/** Rules shared by the month and summary views. */
final class NetWorthMonth {

  /** The first month with ECB rates. */
  static final YearMonth FIRST = YearMonth.of(1999, 1);

  private NetWorthMonth() {}

  /** A month converts at its last day; the current month at today (the newest rate there is). */
  static LocalDate conversionDate(YearMonth month, LocalDate today) {
    LocalDate end = month.atEndOfMonth();
    return end.isAfter(today) ? today : end;
  }

  static void requireEditable(YearMonth month, LocalDate today) {
    if (month.isAfter(YearMonth.from(today))) {
      throw new BadRequestException("Non si possono inserire mesi futuri.");
    }
    if (month.isBefore(FIRST)) {
      throw new BadRequestException("I mesi prima di gennaio 1999 non sono supportati.");
    }
  }

  /** Change in percent of {@code previous}; none when there is nothing to compare with. */
  static BigDecimal percent(BigDecimal delta, BigDecimal previous) {
    if (delta == null || previous == null || previous.signum() == 0) {
      return null;
    }
    return delta.multiply(BigDecimal.valueOf(100)).divide(previous, 2, RoundingMode.HALF_UP);
  }

  /** CHF as returned by the API: 2 decimals, half-up (spec). */
  static BigDecimal chf(BigDecimal amount) {
    return amount == null ? null : amount.setScale(2, RoundingMode.HALF_UP);
  }
}
