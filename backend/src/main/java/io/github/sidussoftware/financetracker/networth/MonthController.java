package io.github.sidussoftware.financetracker.networth;

import io.github.sidussoftware.financetracker.networth.dto.MonthResponse;
import io.github.sidussoftware.financetracker.networth.dto.SaveMonthRequest;
import jakarta.validation.Valid;
import java.time.YearMonth;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/net-worth/months")
class MonthController {

  private final MonthService months;

  MonthController(MonthService months) {
    this.months = months;
  }

  @GetMapping("/{month}")
  MonthResponse read(@PathVariable YearMonth month) {
    return months.read(month);
  }

  @PutMapping("/{month}")
  MonthResponse save(@PathVariable YearMonth month, @Valid @RequestBody SaveMonthRequest request) {
    return months.save(month, request);
  }
}
