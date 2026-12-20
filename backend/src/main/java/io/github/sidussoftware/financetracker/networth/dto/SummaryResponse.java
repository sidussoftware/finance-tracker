package io.github.sidussoftware.financetracker.networth.dto;

import java.util.List;

public record SummaryResponse(List<SummaryMonth> months) {}
