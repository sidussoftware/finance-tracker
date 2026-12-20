package io.github.sidussoftware.financetracker.rates;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.time.Clock;
import java.time.LocalDate;

/** Spring creates it, so it can use the repository; blank values are left to @NotBlank. */
public class AllowedCurrencyValidator implements ConstraintValidator<AllowedCurrency, String> {

  private final ExchangeRateRepository repository;
  private final Clock clock;

  public AllowedCurrencyValidator(ExchangeRateRepository repository, Clock clock) {
    this.repository = repository;
    this.clock = clock;
  }

  @Override
  public boolean isValid(String currency, ConstraintValidatorContext context) {
    return currency == null
        || currency.isBlank()
        || repository.allowedCurrencies(LocalDate.now(clock)).contains(currency);
  }
}
