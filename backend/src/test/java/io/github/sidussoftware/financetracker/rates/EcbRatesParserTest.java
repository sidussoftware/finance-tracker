package io.github.sidussoftware.financetracker.rates;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class EcbRatesParserTest {

  private static InputStream fixture(String name) {
    return EcbRatesParserTest.class.getResourceAsStream("/ecb/" + name);
  }

  @Test
  void parsesDaysAndCurrencies() {
    List<ExchangeRate> rates = EcbRatesParser.parse(fixture("hist-90d.xml"));

    assertThat(rates)
        .hasSize(6)
        .contains(new ExchangeRate(LocalDate.of(2026, 12, 18), "CHF", new BigDecimal("0.9312")));
  }

  @Test
  void skipsMissingRates() {
    assertThat(EcbRatesParser.parse(fixture("missing-rate.xml")))
        .containsExactly(
            new ExchangeRate(LocalDate.of(2026, 12, 18), "CHF", new BigDecimal("0.9312")));
  }

  @Test
  void rejectsFileWithoutRates() {
    String xml =
        """
        <?xml version="1.0"?>
        <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
          <soap:Body><soap:Fault><faultstring>Service unavailable</faultstring></soap:Fault></soap:Body>
        </soap:Envelope>
        """;

    assertThatThrownBy(() ->
            EcbRatesParser.parse(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8))))
        .isInstanceOf(EcbFormatException.class);
  }

  @Test
  void rejectsMalformedXml() {
    assertThatThrownBy(() -> EcbRatesParser.parse(fixture("malformed.xml")))
        .isInstanceOf(EcbFormatException.class);
  }

  @Test
  void rejectsExternalEntities() {
    String xml =
        """
        <?xml version="1.0"?>
        <!DOCTYPE Envelope [<!ENTITY rate SYSTEM "file:///etc/hostname">]>
        <Envelope><Cube><Cube time="2026-12-18"><Cube currency="CHF" rate="&rate;"/></Cube></Cube>
        </Envelope>
        """;

    assertThatThrownBy(() ->
            EcbRatesParser.parse(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8))))
        .isInstanceOf(EcbFormatException.class);
  }
}
