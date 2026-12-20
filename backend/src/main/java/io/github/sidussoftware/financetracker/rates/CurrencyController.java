package io.github.sidussoftware.financetracker.rates;

import io.github.sidussoftware.financetracker.rates.dto.CurrenciesResponse;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/currencies")
class CurrencyController {

  private final ExchangeRateRepository repository;
  private final Clock clock;

  CurrencyController(ExchangeRateRepository repository, Clock clock) {
    this.repository = repository;
    this.clock = clock;
  }

  @GetMapping
  CurrenciesResponse currencies() {
    return new CurrenciesResponse(
        repository.allowedCurrencies(LocalDate.now(clock)),
        repository.latestRateDate().orElse(null));
  }
}
