package io.github.sidussoftware.financetracker.rates.dto;

import java.time.LocalDate;
import java.util.List;

/** Currencies allowed for new amounts, and the date of the newest ECB rate (null if none). */
public record CurrenciesResponse(List<String> currencies, LocalDate ratesAsOf) {}
