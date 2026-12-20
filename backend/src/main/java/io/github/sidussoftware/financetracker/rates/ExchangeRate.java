package io.github.sidussoftware.financetracker.rates;

import java.math.BigDecimal;
import java.time.LocalDate;

/** An ECB reference rate: units of {@code currency} per 1 EUR on {@code rateDate}. */
public record ExchangeRate(LocalDate rateDate, String currency, BigDecimal rate) {}
