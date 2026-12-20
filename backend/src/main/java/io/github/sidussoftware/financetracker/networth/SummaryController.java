package io.github.sidussoftware.financetracker.networth;

import io.github.sidussoftware.financetracker.networth.dto.SummaryResponse;
import java.time.YearMonth;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SummaryController {

  private final SummaryService summaries;

  SummaryController(SummaryService summaries) {
    this.summaries = summaries;
  }

  @GetMapping("/api/v1/net-worth/summary")
  SummaryResponse summary(
      @RequestParam(required = false) YearMonth from,
      @RequestParam(required = false) YearMonth to) {
    return summaries.summary(from, to);
  }
}
