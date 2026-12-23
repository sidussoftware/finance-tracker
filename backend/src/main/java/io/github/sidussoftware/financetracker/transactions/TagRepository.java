package io.github.sidussoftware.financetracker.transactions;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TagRepository extends JpaRepository<Tag, UUID> {

  @Query(
      value =
          """
          select tag_id as id, count(*) as total from transaction_tags
           where tag_id in (:ids) group by tag_id
          """,
      nativeQuery = true)
  List<UsageCount> transactionCounts(Collection<UUID> ids);

  @Query(
      value =
          """
          select * from tags
           where lower(name) in (select lower(n) from unnest(cast(:names as text[])) as n)
          """,
      nativeQuery = true)
  List<Tag> findByNames(String[] names);
}
