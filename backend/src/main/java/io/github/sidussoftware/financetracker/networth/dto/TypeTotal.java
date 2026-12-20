package io.github.sidussoftware.financetracker.networth.dto;

import io.github.sidussoftware.financetracker.networth.PositionType;
import java.math.BigDecimal;

public record TypeTotal(PositionType type, BigDecimal totalChf) {}
