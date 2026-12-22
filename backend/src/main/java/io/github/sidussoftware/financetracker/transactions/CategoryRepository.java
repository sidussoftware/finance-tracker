package io.github.sidussoftware.financetracker.transactions;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CategoryRepository extends JpaRepository<Category, UUID> {

  /** Whether a category other than {@code id} (null: any) has this type and name, ignoring case. */
  @Query(
      value =
          """
          select exists (select 1 from categories
                          where type = :type and lower(name) = lower(:name)
                            and id is distinct from cast(:id as uuid))
          """,
      nativeQuery = true)
  boolean nameExists(String type, String name, UUID id);

  @Query(
      value =
          """
          select category_id as id, count(*) as total from transactions
           where category_id in (:ids) group by category_id
          """,
      nativeQuery = true)
  List<UsageCount> transactionCounts(Collection<UUID> ids);
}
