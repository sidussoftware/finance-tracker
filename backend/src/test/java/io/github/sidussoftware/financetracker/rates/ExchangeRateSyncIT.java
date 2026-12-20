package io.github.sidussoftware.financetracker.rates;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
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

  private MockRestServiceServer server;
  private ExchangeRateSync sync;

  @BeforeEach
  void setUp() {
    jdbc.sql("delete from exchange_rates").update();
    RestClient.Builder builder = RestClient.builder();
    server = MockRestServiceServer.bindTo(builder).build();
    sync = new ExchangeRateSync(repository, builder, "http://ecb.test");
  }

  private static ClassPathResource fixture(String name) {
    return new ClassPathResource("ecb/" + name);
  }

  private long rowCount() {
    return jdbc.sql("select count(*) from exchange_rates").query(Long.class).single();
  }

  private void storeOldRates() throws IOException {
    try (InputStream in = fixture("hist-old.xml").getInputStream()) {
      repository.insertMissing(EcbRatesParser.parse(in));
    }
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
    storeOldRates();
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("hist-90d.xml"), MediaType.TEXT_XML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(4 + 6);
  }

  @Test
  void malformedResponseInsertsNothing(CapturedOutput output) throws IOException {
    storeOldRates();
    server
        .expect(requestTo(LAST_90_DAYS))
        .andRespond(withSuccess(fixture("malformed.xml"), MediaType.TEXT_HTML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(4);
    assertThat(output).contains("ERROR").contains(LAST_90_DAYS);
  }

  @Test
  void truncatedResponseInsertsNothing() throws IOException {
    storeOldRates();
    String full = fixture("hist-90d.xml").getContentAsString(StandardCharsets.UTF_8);
    // Cut after the first day's rates: a streaming insert would already have stored them.
    String truncated = full.substring(0, full.indexOf("<Cube time=\"2026-12-17\">"));
    server.expect(requestTo(LAST_90_DAYS)).andRespond(withSuccess(truncated, MediaType.TEXT_XML));

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(4);
  }

  @Test
  void serverErrorDoesNotThrow(CapturedOutput output) throws IOException {
    storeOldRates();
    server.expect(requestTo(LAST_90_DAYS)).andRespond(withServerError());

    sync.sync();

    server.verify();
    assertThat(rowCount()).isEqualTo(4);
    assertThat(output).contains("ERROR").contains(LAST_90_DAYS);
  }
}
