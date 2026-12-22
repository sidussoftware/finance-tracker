package io.github.sidussoftware.financetracker.transactions.dto;

import io.github.sidussoftware.financetracker.transactions.TransactionType;
import java.util.UUID;

public record CategoryResponse(UUID id, String name, TransactionType type, long transactionCount) {}
