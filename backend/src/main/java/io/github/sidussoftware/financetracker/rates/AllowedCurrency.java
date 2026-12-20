package io.github.sidussoftware.financetracker.rates;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

/** A currency allowed for new amounts (see {@link ExchangeRateRepository#allowedCurrencies}). */
@Target({FIELD, PARAMETER, RECORD_COMPONENT})
@Retention(RUNTIME)
@Constraint(validatedBy = AllowedCurrencyValidator.class)
public @interface AllowedCurrency {

  String message() default "Valuta non disponibile.";

  Class<?>[] groups() default {};

  Class<? extends Payload>[] payload() default {};
}
