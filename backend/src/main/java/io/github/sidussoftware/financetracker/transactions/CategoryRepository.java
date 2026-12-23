package io.github.sidussoftware.financetracker.transactions;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CategoryRepository extends JpaRepository<Category, UUID> {

  @Query(
      value =
          """
          select category_id as id, count(*) as total from transactions
           where category_id in (:ids) group by category_id
          """,
      nativeQuery = true)
  List<UsageCount> transactionCounts(Collection<UUID> ids);
}
