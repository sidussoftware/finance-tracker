package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.config.BadRequestException;
import io.github.sidussoftware.financetracker.transactions.dto.CategoryReport;
import io.github.sidussoftware.financetracker.transactions.dto.MonthlyReport;
import io.github.sidussoftware.financetracker.transactions.dto.TagReport;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Year;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/**
 * Totals in CHF, each transaction converted at its own date. The sums are rounded, not the rows, so
 * a grand total can differ by a cent from the sum of the rounded lines.
 */
@Service
class TransactionReportService {

  private static final int FIRST_YEAR = 1999;

  /** Every transaction of the period, converted, with its type. */
  private static final String CONVERTED =
      """
      with converted as (
        select t.id, t.booking_date, t.category_id, c.type, c.name as category,
               to_chf(t.amount, t.currency, t.booking_date) as chf
          from transactions t join categories c on c.id = t.category_id
         where t.booking_date between :from and :to
      )
      """;

  private static final String INCOME = "coalesce(sum(chf) filter (where type = 'INCOME'), 0)";
  private static final String EXPENSE = "coalesce(sum(chf) filter (where type = 'EXPENSE'), 0)";

  private final JdbcClient jdbc;
  private final Clock clock;

  TransactionReportService(JdbcClient jdbc, Clock clock) {
    this.jdbc = jdbc;
    this.clock = clock;
  }

  MonthlyReport monthly(Integer requested) {
    int thisYear = LocalDate.now(clock).getYear();
    int year = requested == null ? thisYear : requested;
    if (year < FIRST_YEAR || year > thisYear) {
      throw new BadRequestException("Anno non valido.");
    }
    // The row without a month is the total of the year.
    List<MonthlyReport.Month> rows =
        jdbc.sql(
                CONVERTED
                    + """
                    select m.month, round(%1$s, 2) as income, round(%2$s, 2) as expense,
                           round(%1$s - %2$s, 2) as balance
                      from generate_series(1, 12) as m(month)
                      left join converted on extract(month from booking_date) = m.month
                     group by grouping sets ((m.month), ())
                     order by m.month
                    """
                        .formatted(INCOME, EXPENSE))
            .param("from", Year.of(year).atDay(1))
            .param("to", LocalDate.of(year, 12, 31))
            .query((rs, i) -> {
              int month = rs.getInt("month");
              return new MonthlyReport.Month(
                  rs.wasNull() ? null : YearMonth.of(year, month),
                  rs.getBigDecimal("income"),
                  rs.getBigDecimal("expense"),
                  rs.getBigDecimal("balance"));
            })
            .list();
    // PostgreSQL sorts null last.
    MonthlyReport.Month total = rows.getLast();
    return new MonthlyReport(
        year,
        List.copyOf(rows.subList(0, 12)),
        total.incomeChf(),
        total.expenseChf(),
        total.balanceChf());
  }

  CategoryReport byCategory(TransactionType type, LocalDate from, LocalDate to) {
    requireOrdered(from, to);
    List<CategoryReport.Row> rows = new ArrayList<>();
    BigDecimal[] total = new BigDecimal[1];
    // The row without a category is the total.
    jdbc.sql(
            CONVERTED
                + """
                select category_id, category, round(coalesce(sum(chf), 0), 2) as total
                  from converted where type = :type
                 group by grouping sets ((category_id, category), ())
                 order by coalesce(sum(chf), 0) desc, lower(category)
                """)
        .param("from", from == null ? LocalDate.of(FIRST_YEAR, 1, 1) : from)
        .param("to", to == null ? LocalDate.now(clock) : to)
        .param("type", type.name())
        .query(rs -> {
          UUID id = rs.getObject("category_id", UUID.class);
          if (id == null) {
            total[0] = rs.getBigDecimal("total");
          } else {
            rows.add(
                new CategoryReport.Row(id, rs.getString("category"), rs.getBigDecimal("total")));
          }
        });
    return new CategoryReport(rows, total[0]);
  }

  TagReport byTag(LocalDate from, LocalDate to) {
    requireOrdered(from, to);
    return new TagReport(
        jdbc.sql(
                CONVERTED
                    + """
                    select g.id, g.name, round(%1$s, 2) as income, round(%2$s, 2) as expense
                      from converted
                      join transaction_tags tt on tt.transaction_id = converted.id
                      join tags g on g.id = tt.tag_id
                     group by g.id, g.name
                     order by %2$s desc, lower(g.name)
                    """
                        .formatted(INCOME, EXPENSE))
            .param("from", from == null ? LocalDate.of(FIRST_YEAR, 1, 1) : from)
            .param("to", to == null ? LocalDate.now(clock) : to)
            .query((rs, i) ->
                new TagReport.Row(
                    rs.getObject("id", UUID.class),
                    rs.getString("name"),
                    rs.getBigDecimal("income"),
                    rs.getBigDecimal("expense")))
            .list());
  }

  private static void requireOrdered(LocalDate from, LocalDate to) {
    if (from != null && to != null && from.isAfter(to)) {
      throw new BadRequestException("Intervallo non valido.");
    }
  }
}
