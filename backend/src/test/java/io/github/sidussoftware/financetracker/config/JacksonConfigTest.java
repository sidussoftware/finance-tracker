package io.github.sidussoftware.financetracker.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;
import tools.jackson.databind.json.JsonMapper;

@JsonTest
class JacksonConfigTest {

  @Autowired JsonMapper mapper;

  record Amount(BigDecimal amount) {}

  @Test
  void bigDecimalIsAPlainString() {
    assertThat(mapper.writeValueAsString(Map.of("amount", new BigDecimal("1E+3"))))
        .isEqualTo("{\"amount\":\"1000\"}");
    assertThat(mapper.writeValueAsString(new Amount(new BigDecimal("12400.00"))))
        .isEqualTo("{\"amount\":\"12400.00\"}");
  }

  @Test
  void readsStringsAndNumbers() {
    assertThat(mapper.readValue("{\"amount\":\"0.10\"}", Amount.class).amount()).isEqualTo("0.10");
    assertThat(mapper.readValue("{\"amount\":0.10}", Amount.class).amount()).isEqualTo("0.10");
  }
}
