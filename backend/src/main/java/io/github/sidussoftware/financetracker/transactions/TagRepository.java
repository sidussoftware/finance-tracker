package io.github.sidussoftware.financetracker.transactions;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TagRepository extends JpaRepository<Tag, UUID> {

  /** Whether a tag other than {@code id} (null: any) has this name, ignoring case. */
  @Query(
      value =
          """
          select exists (select 1 from tags
                          where lower(name) = lower(:name) and id is distinct from cast(:id as uuid))
          """,
      nativeQuery = true)
  boolean nameExists(String name, UUID id);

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
