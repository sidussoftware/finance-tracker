package io.github.sidussoftware.financetracker.config;

import java.math.BigDecimal;
import org.springframework.boot.jackson.JacksonComponent;
import tools.jackson.core.JsonGenerator;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ser.std.StdSerializer;

/** Money and other decimals as JSON strings, never in exponent notation (standard 07). */
@JacksonComponent
class BigDecimalSerializer extends StdSerializer<BigDecimal> {

  BigDecimalSerializer() {
    super(BigDecimal.class);
  }

  @Override
  public void serialize(BigDecimal value, JsonGenerator generator, SerializationContext context) {
    generator.writeString(value.toPlainString());
  }
}
