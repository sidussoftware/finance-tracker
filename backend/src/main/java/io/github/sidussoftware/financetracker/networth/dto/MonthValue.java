package io.github.sidussoftware.financetracker.networth.dto;

import java.math.BigDecimal;
import java.util.UUID;

/** One position's value; checked row by row by the service, so errors can name the row. */
public record MonthValue(
    UUID positionId, BigDecimal quantity, BigDecimal price, BigDecimal value) {}
