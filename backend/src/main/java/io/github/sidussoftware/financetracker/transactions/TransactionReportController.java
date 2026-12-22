package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.transactions.dto.CategoryReport;
import io.github.sidussoftware.financetracker.transactions.dto.MonthlyReport;
import io.github.sidussoftware.financetracker.transactions.dto.TagReport;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/transaction-reports")
class TransactionReportController {

  private final TransactionReportService reports;

  TransactionReportController(TransactionReportService reports) {
    this.reports = reports;
  }

  @GetMapping("/monthly")
  MonthlyReport monthly(@RequestParam(required = false) Integer year) {
    return reports.monthly(year);
  }

  @GetMapping("/by-category")
  CategoryReport byCategory(
      @RequestParam TransactionType type,
      @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to) {
    return reports.byCategory(type, from, to);
  }

  @GetMapping("/by-tag")
  TagReport byTag(
      @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate to) {
    return reports.byTag(from, to);
  }
}
