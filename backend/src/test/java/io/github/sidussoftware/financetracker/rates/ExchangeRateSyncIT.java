package io.github.sidussoftware.financetracker.rates;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@ExtendWith(OutputCaptureExtension.class)
class ExchangeRateSyncIT {

  private static final String HISTORY = "http://ecb.test/eurofxref-hist.xml";
  private static final String LAST_90_DAYS = "http://ecb.test/eurofxref-hist-90d.xml";

  @Autowired ExchangeRateRepository repository;
  @Autowired JdbcClient jdbc;
  @Autowired JdbcTemplate jdbcTemplate;

  private RestClient.Builder builder;
  private MockRestServiceServer server;
  private ExchangeRateSync sync;

  @BeforeEach
  void setUp() {
    jdbc.sql("delete from exchange_rates").update();
    builder = RestClient.builder();
    server = MockRestServiceServer.bindTo(builder).build();
    sync = new ExchangeRateSync(repository, builder, "http://ecb.test", mock(TaskScheduler.class));
  }

  private static ClassPathResource fixture(String name) {
    return new ClassPathResource("ecb/" + name);
  }

  private long rowCount() {
    return jdbc.sql("select count(*) from exchange_rates").query(Long.class).single();
  }

  /** A loaded history: 4 rates from 1999 and one from yesterday. */
  private void storeHistory() throws IOException {
    try (InputStream in = fixture("hist-old.xml").getInputStream()) {
      repository.insertMissing(EcbRatesParser.parse(in));
    }
    repository.insertMissing(
        List.of(new ExchangeRate(LocalDate.now().minusDays(1), "CHF", BigDecimal.ONE)));
  }

  @Test
  void emptyTableDownloadsHistoryThen90Days() {
    server
        .expect(requestTo(HISTORY))
        .andExpect(method(HttpMethod.GET))
        .andRespond(withSuccess(fixture("hist-old.xml"), MediaType.TEXT_XML));
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("hist-90d.xml"), MediaType.TEXT_XML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(4 + 6);
  }

  @Test
  void withOldRatesDownloadsOnly90Days() throws IOException {
    storeHistory();
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("hist-90d.xml"), MediaType.TEXT_XML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(5 + 6);
  }

  @Test
  void malformedResponseInsertsNothing(CapturedOutput output) throws IOException {
    storeHistory();
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("malformed.xml"), MediaType.TEXT_HTML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(5);
    assertThat(output).contains("ERROR").contains(LAST_90_DAYS);
  }

  @Test
  void truncatedResponseInsertsNothing() throws IOException {
    storeHistory();
    String full = fixture("hist-90d.xml").getContentAsString(StandardCharsets.UTF_8);
    // Cut after the first day's rates: a streaming insert would already have stored them.
    String truncated = full.substring(0, full.indexOf("<Cube time=\"2026-12-17\">"));
    server.expect(requestTo(LAST_90_DAYS)).andRespond(withSuccess(truncated, MediaType.TEXT_XML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(5);
  }

  @Test
  void gapLongerThan90DaysDownloadsHistoryAgain() throws IOException {
    try (InputStream in = fixture("hist-old.xml").getInputStream()) {
      repository.insertMissing(EcbRatesParser.parse(in));
    }
    repository.insertMissing(
        List.of(new ExchangeRate(LocalDate.now().minusDays(100), "CHF", BigDecimal.ONE)));
    server
        .expect(requestTo(HISTORY))
        .andRespond(withSuccess(fixture("hist-old.xml"), MediaType.TEXT_XML));
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("hist-90d.xml"), MediaType.TEXT_XML));

    sync.sync();

    server.verify();
  }

  @Test
  void databaseErrorDoesNotThrow(CapturedOutput output) {
    ExchangeRateRepository broken =
        new ExchangeRateRepository(jdbc, jdbcTemplate) {
          @Override
          boolean hasRatesBefore(LocalDate date) {
            throw new DataAccessResourceFailureException("database down");
          }
        };

    new ExchangeRateSync(broken, builder, "http://ecb.test", mock(TaskScheduler.class)).sync();

    assertThat(output).contains("ERROR").contains("database down");
  }

  @Test
  void startupSyncRunsOnTheSchedulerNotTheCallingThread() {
    TaskScheduler scheduler = mock(TaskScheduler.class);
    sync = new ExchangeRateSync(repository, builder, "http://ecb.test", scheduler);

    // Spring Boot reports the app ready only after this listener returns: no download here.
    sync.syncAfterStartup();
    server.verify();

    ArgumentCaptor<Runnable> task = ArgumentCaptor.forClass(Runnable.class);
    verify(scheduler).schedule(task.capture(), any(Instant.class));
    server
        .expect(requestTo(HISTORY))
        .andRespond(withSuccess(fixture("hist-old.xml"), MediaType.TEXT_XML));
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("hist-90d.xml"), MediaType.TEXT_XML));
    task.getValue().run();
    server.verify();
    assertThat(rowCount()).isEqualTo(4 + 6);
  }

  @Test
  void serverErrorDoesNotThrow(CapturedOutput output) throws IOException {
    storeHistory();
    server.expect(requestTo(LAST_90_DAYS)).andRespond(withServerError());

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(5);
    assertThat(output).contains("ERROR").contains(LAST_90_DAYS);
  }
}
