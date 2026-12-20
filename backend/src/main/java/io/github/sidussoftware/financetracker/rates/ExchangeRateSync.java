package io.github.sidussoftware.financetracker.rates;

import io.github.sidussoftware.financetracker.config.AppProperties;
import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.TaskScheduler;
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

  /** Days the 90-day file surely covers (it ends at the last business day). */
  private static final int LAST_90_DAYS_REACH = 85;

  private static final ZoneId ZURICH = ZoneId.of("Europe/Zurich");

  private final ExchangeRateRepository repository;
  private final RestClient restClient;
  private final String baseUrl;
  private final TaskScheduler scheduler;

  @Autowired
  ExchangeRateSync(
      ExchangeRateRepository repository, AppProperties properties, TaskScheduler scheduler) {
    this(
        repository,
        RestClient.builder().requestFactory(timeouts()),
        properties.ecb().baseUrl(),
        scheduler);
  }

  ExchangeRateSync(
      ExchangeRateRepository repository,
      RestClient.Builder builder,
      String baseUrl,
      TaskScheduler scheduler) {
    this.repository = repository;
    this.restClient = builder.build();
    this.baseUrl = baseUrl;
    this.scheduler = scheduler;
  }

  // A hung ECB call must not block the scheduler thread forever.
  private static SimpleClientHttpRequestFactory timeouts() {
    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(Duration.ofSeconds(10));
    factory.setReadTimeout(Duration.ofSeconds(60));
    return factory;
  }

  // Boot reports the app ready (health UP) only after this returns: never wait for the ECB here.
  @EventListener(ApplicationReadyEvent.class)
  void syncAfterStartup() {
    scheduler.schedule(this::sync, Instant.now());
  }

  @Scheduled(cron = "0 0 17 * * *", zone = "Europe/Zurich")
  public void sync() {
    try {
      if (needsHistory()) {
        download("eurofxref-hist.xml");
      }
      download("eurofxref-hist-90d.xml");
    } catch (RuntimeException e) {
      log.error("ECB rates sync failed", e);
    }
  }

  /** History never fully loaded, or a gap the 90-day file can no longer close. */
  private boolean needsHistory() {
    LocalDate reachedBy90DayFile = LocalDate.now(ZURICH).minusDays(LAST_90_DAYS_REACH);
    return !repository.hasRatesBefore(HISTORY_LOADED_BEFORE)
        || repository.latestRateDate().map(reachedBy90DayFile::isAfter).orElse(true);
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
