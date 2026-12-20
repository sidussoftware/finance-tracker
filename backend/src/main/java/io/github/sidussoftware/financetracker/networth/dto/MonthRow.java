package io.github.sidussoftware.financetracker.networth.dto;

import io.github.sidussoftware.financetracker.networth.EntryMode;
import io.github.sidussoftware.financetracker.networth.PositionType;
import java.math.BigDecimal;
import java.util.UUID;

public record MonthRow(
    UUID positionId,
    String name,
    PositionType type,
    EntryMode entryMode,
    String currency,
    boolean archived,
    BigDecimal quantity,
    BigDecimal price,
    BigDecimal value,
    BigDecimal valueChf,
    BigDecimal previousValueChf,
    BigDecimal deltaChf,
    BigDecimal deltaPercent) {}
