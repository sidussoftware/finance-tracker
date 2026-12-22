package io.github.sidussoftware.financetracker.transactions.dto;

import java.util.UUID;

public record TagResponse(UUID id, String name, long transactionCount) {}
