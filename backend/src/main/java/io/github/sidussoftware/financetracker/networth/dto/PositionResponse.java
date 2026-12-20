package io.github.sidussoftware.financetracker.networth.dto;

import io.github.sidussoftware.financetracker.networth.EntryMode;
import io.github.sidussoftware.financetracker.networth.PositionType;
import java.util.UUID;

public record PositionResponse(
    UUID id,
    String name,
    PositionType type,
    EntryMode entryMode,
    String currency,
    boolean archived,
    boolean hasValues,
    long version) {}
