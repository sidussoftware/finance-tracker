package io.github.sidussoftware.financetracker.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** "Today" is the owner's day in Switzerland; tests replace this bean with a fixed clock. */
@Configuration
class ClockConfig {

  @Bean
  Clock clock() {
    return Clock.system(ZoneId.of("Europe/Zurich"));
  }
}
