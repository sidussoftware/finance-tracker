package io.github.sidussoftware.financetracker.networth.dto;

import jakarta.validation.constraints.NotNull;
import java.util.List;

/** All the month's values: positions left out have no value that month. */
public record SaveMonthRequest(
    @NotNull List<@NotNull(message = "Riga vuota.") MonthValue> values) {}
