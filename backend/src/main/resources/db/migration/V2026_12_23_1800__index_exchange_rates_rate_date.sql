-- For the newest rate date and the currencies with a recent rate, which read the whole table without it.
CREATE INDEX ix_exchange_rates_rate_date ON exchange_rates (rate_date);
