package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.chf;
import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.percent;

import io.github.sidussoftware.financetracker.config.BadRequestException;
import io.github.sidussoftware.financetracker.networth.dto.SummaryMonth;
import io.github.sidussoftware.financetracker.networth.dto.SummaryResponse;
import io.github.sidussoftware.financetracker.networth.dto.TypeTotal;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
class SummaryService {

  private final JdbcClient jdbc;
  private final Clock clock;

  SummaryService(JdbcClient jdbc, Clock clock) {
    this.jdbc = jdbc;
    this.clock = clock;
  }

  SummaryResponse summary(YearMonth from, YearMonth to) {
    LocalDate today = LocalDate.now(clock);
    YearMonth last = to == null ? YearMonth.from(today) : to;
    YearMonth first = from == null ? last.minusMonths(23) : from;
    if (first.isAfter(last)) {
      throw new BadRequestException("Intervallo non valido.");
    }

    // The month before `first` too, for its delta.
    Map<YearMonth, Map<PositionType, BigDecimal>> totals = new TreeMap<>();
    jdbc.sql(
            """
            select v.month, p.type,
                   sum(to_chf(v.value, p.currency,
                              least((v.month + interval '1 month - 1 day')::date, :today))) as total_chf
              from position_values v
              join positions p on p.id = v.position_id
             where v.month between :before and :last
             group by v.month, p.type
            """)
        .param("today", today)
        .param("before", first.minusMonths(1).atDay(1))
        .param("last", last.atDay(1))
        .query((rs, i) ->
            totals
                .computeIfAbsent(
                    YearMonth.from(rs.getObject("month", LocalDate.class)),
                    m -> new EnumMap<>(PositionType.class))
                .put(PositionType.valueOf(rs.getString("type")), rs.getBigDecimal("total_chf")))
        .list();

    List<SummaryMonth> months = new ArrayList<>();
    totals.forEach((month, byType) -> {
      if (month.isBefore(first)) {
        return;
      }
      BigDecimal total = sum(byType);
      Map<PositionType, BigDecimal> before = totals.get(month.minusMonths(1));
      BigDecimal previous = before == null ? null : sum(before);
      BigDecimal delta = previous == null ? null : total.subtract(previous);
      months.add(
          new SummaryMonth(
              month,
              chf(total),
              chf(delta),
              percent(delta, previous),
              byType.entrySet().stream()
                  .map(e -> new TypeTotal(e.getKey(), chf(e.getValue())))
                  .toList()));
    });
    return new SummaryResponse(months);
  }

  private static BigDecimal sum(Map<PositionType, BigDecimal> byType) {
    return byType.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
  }
}
