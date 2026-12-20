package io.github.sidussoftware.financetracker.rates;

import io.github.sidussoftware.financetracker.rates.dto.CurrenciesResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.TreeSet;
import java.util.stream.Stream;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/currencies")
class CurrencyController {

  private static final ZoneId ZURICH = ZoneId.of("Europe/Zurich");

  private final ExchangeRateRepository repository;

  CurrencyController(ExchangeRateRepository repository) {
    this.repository = repository;
  }

  /**
   * CHF, EUR and every currency the ECB published in the last 14 days (spec: allowed currencies).
   */
  @GetMapping
  CurrenciesResponse currencies() {
    LocalDate since = LocalDate.now(ZURICH).minusDays(ExchangeRateRepository.MAX_RATE_AGE_DAYS);
    var currencies =
        new TreeSet<>(
            Stream.concat(
                    Stream.of("CHF", "EUR"), repository.currenciesWithRateSince(since).stream())
                .toList());
    return new CurrenciesResponse(
        List.copyOf(currencies), repository.latestRateDate().orElse(null));
  }
}
