package io.github.sidussoftware.financetracker.rates;

import io.github.sidussoftware.financetracker.config.AppProperties;
import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/** Keeps {@code exchange_rates} up to date with the ECB reference rates. */
@Service
@ConditionalOnBooleanProperty("app.ecb.enabled")
public class ExchangeRateSync {

  private static final Logger log = LoggerFactory.getLogger(ExchangeRateSync.class);

  /** The full history starts in 1999: without rates before 2000 it was never fully loaded. */
  private static final LocalDate HISTORY_LOADED_BEFORE = LocalDate.of(2000, 1, 1);

  private final ExchangeRateRepository repository;
  private final RestClient restClient;
  private final String baseUrl;

  @Autowired
  ExchangeRateSync(ExchangeRateRepository repository, AppProperties properties) {
    this(repository, RestClient.builder().requestFactory(timeouts()), properties.ecb().baseUrl());
  }

  ExchangeRateSync(ExchangeRateRepository repository, RestClient.Builder builder, String baseUrl) {
    this.repository = repository;
    this.restClient = builder.build();
    this.baseUrl = baseUrl;
  }

  // A hung ECB call must not block the scheduler thread forever.
  private static SimpleClientHttpRequestFactory timeouts() {
    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(Duration.ofSeconds(10));
    factory.setReadTimeout(Duration.ofSeconds(60));
    return factory;
  }

  @EventListener(ApplicationReadyEvent.class)
  @Scheduled(cron = "0 0 17 * * *", zone = "Europe/Zurich")
  public void sync() {
    if (!repository.hasRatesBefore(HISTORY_LOADED_BEFORE)) {
      download("eurofxref-hist.xml");
    }
    download("eurofxref-hist-90d.xml");
  }

  private void download(String file) {
    String url = baseUrl + "/" + file;
    try {
      byte[] body = restClient.get().uri(url).retrieve().body(byte[].class);
      if (body == null) {
        throw new EcbFormatException("empty response");
      }
      // Parse the whole file before inserting, so a broken download stores nothing.
      List<ExchangeRate> rates = EcbRatesParser.parse(new ByteArrayInputStream(body));
      int inserted = repository.insertMissing(rates);
      log.info("ECB rates from {}: {} read, {} new", url, rates.size(), inserted);
    } catch (RuntimeException e) {
      log.error("ECB rates download from {} failed", url, e);
    }
  }
}
