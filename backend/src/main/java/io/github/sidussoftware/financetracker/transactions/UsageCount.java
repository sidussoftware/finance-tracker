package io.github.sidussoftware.financetracker.transactions;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** How many transactions use a category or a tag; one without any has no row. */
interface UsageCount {

  UUID getId();

  long getTotal();

  static Map<UUID, Long> byId(Collection<UsageCount> counts) {
    return counts.stream().collect(Collectors.toMap(UsageCount::getId, UsageCount::getTotal));
  }
}
