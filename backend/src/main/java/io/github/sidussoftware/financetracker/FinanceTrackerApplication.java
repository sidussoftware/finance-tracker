package io.github.sidussoftware.financetracker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class FinanceTrackerApplication {

  public static void main(String[] args) {
    SpringApplication.run(FinanceTrackerApplication.class, args);
  }
}
