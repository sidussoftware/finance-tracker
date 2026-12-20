package io.github.sidussoftware.financetracker.rates;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;

/**
 * Reads an ECB reference rates file: {@code <Cube time="…">} days holding {@code <Cube currency="…"
 * rate="…"/>} entries.
 */
final class EcbRatesParser {

  private static final Pattern CURRENCY = Pattern.compile("[A-Z]{3}");

  private EcbRatesParser() {}

  /** Throws {@link EcbFormatException} on anything but a complete, DTD-free ECB envelope. */
  static List<ExchangeRate> parse(InputStream xml) {
    XMLInputFactory factory = XMLInputFactory.newFactory();
    factory.setProperty(XMLInputFactory.SUPPORT_DTD, false);
    factory.setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false);
    try {
      XMLStreamReader reader = factory.createXMLStreamReader(xml);
      try {
        return read(reader);
      } finally {
        reader.close();
      }
    } catch (XMLStreamException | DateTimeParseException e) {
      throw new EcbFormatException("not a valid ECB rates file: " + e.getMessage(), e);
    }
  }

  private static List<ExchangeRate> read(XMLStreamReader reader) throws XMLStreamException {
    List<ExchangeRate> rates = new ArrayList<>();
    LocalDate day = null;
    boolean root = true;
    while (reader.hasNext()) {
      int event = reader.next();
      if (event == XMLStreamConstants.DTD) {
        throw new EcbFormatException("ECB rates file must not contain a DTD");
      }
      if (event != XMLStreamConstants.START_ELEMENT) {
        continue;
      }
      if (root) {
        if (!"Envelope".equals(reader.getLocalName())) {
          throw new EcbFormatException("unexpected root element " + reader.getLocalName());
        }
        root = false;
      } else if ("Cube".equals(reader.getLocalName())) {
        String time = reader.getAttributeValue(null, "time");
        String currency = reader.getAttributeValue(null, "currency");
        if (time != null) {
          day = LocalDate.parse(time);
        } else if (currency != null) {
          if (day == null) {
            throw new EcbFormatException("rate outside a day: " + currency);
          }
          BigDecimal rate = positiveOrNull(reader.getAttributeValue(null, "rate"));
          // The ECB marks missing rates as "N/A" or empty: skip them, keep the rest of the day.
          if (rate != null && CURRENCY.matcher(currency).matches()) {
            rates.add(new ExchangeRate(day, currency, rate));
          }
        }
      }
    }
    if (root) {
      throw new EcbFormatException("empty ECB rates file");
    }
    // Both ECB files always hold rates: none means a gateway error page or a changed format.
    if (rates.isEmpty()) {
      throw new EcbFormatException("no rates in ECB file");
    }
    return rates;
  }

  private static BigDecimal positiveOrNull(String value) {
    try {
      BigDecimal rate = new BigDecimal(value);
      return rate.signum() > 0 ? rate : null;
    } catch (NumberFormatException | NullPointerException e) {
      return null;
    }
  }
}
