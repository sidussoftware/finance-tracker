-- ECB reference rates: units of `currency` per 1 EUR. EUR itself has no rows (it is always 1).
CREATE TABLE exchange_rates (
    id          uuid          PRIMARY KEY,
    rate_date   date          NOT NULL,
    currency    char(3)       NOT NULL,
    rate        numeric(19,6) NOT NULL,
    created_at  timestamptz   NOT NULL DEFAULT now(),
    updated_at  timestamptz   NOT NULL DEFAULT now(),
    -- currency first: it is also the index for "latest rate of X on or before d"
    CONSTRAINT uq_exchange_rates_currency_rate_date UNIQUE (currency, rate_date),
    CONSTRAINT ck_exchange_rates_rate CHECK (rate > 0),
    CONSTRAINT ck_exchange_rates_currency CHECK (currency ~ '^[A-Z]{3}$')
);

-- Latest rate of a currency on or before a date (EUR = 1); raises when there is none.
CREATE FUNCTION exchange_rate_on(rate_currency char(3), on_date date) RETURNS numeric
LANGUAGE plpgsql STABLE AS $$
DECLARE
    found_rate numeric;
BEGIN
    IF rate_currency = 'EUR' THEN
        RETURN 1;
    END IF;
    SELECT r.rate INTO found_rate
      FROM exchange_rates r
     WHERE r.currency = rate_currency AND r.rate_date <= on_date
     ORDER BY r.rate_date DESC
     LIMIT 1;
    IF found_rate IS NULL THEN
        RAISE EXCEPTION 'no % rate on or before %', rate_currency, on_date;
    END IF;
    RETURN found_rate;
END;
$$;

-- amount in `amount_currency` converted to CHF at `on_date`:
-- amount × rate(CHF, d) / rate(amount_currency, d). A NULL amount (an outer join's empty row) is NULL.
-- Parameter names differ from column names: plpgsql would find them ambiguous in a future query.
CREATE FUNCTION to_chf(amount numeric, amount_currency char(3), on_date date) RETURNS numeric
LANGUAGE plpgsql STABLE AS $$
BEGIN
    IF amount IS NULL THEN
        RETURN NULL;
    END IF;
    IF amount_currency = 'CHF' THEN
        RETURN amount;
    END IF;
    RETURN amount * exchange_rate_on('CHF', on_date) / exchange_rate_on(amount_currency, on_date);
END;
$$;
