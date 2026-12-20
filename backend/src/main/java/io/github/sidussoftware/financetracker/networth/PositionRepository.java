package io.github.sidussoftware.financetracker.networth;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PositionRepository extends JpaRepository<Position, UUID> {

  @Query(
      value = "select count(*) > 0 from positions where lower(name) = lower(:name)",
      nativeQuery = true)
  boolean nameExists(String name);

  @Query(
      value = "select count(*) > 0 from positions where lower(name) = lower(:name) and id <> :id",
      nativeQuery = true)
  boolean nameExistsForOther(String name, UUID id);

  @Query(
      value = "select exists (select 1 from position_values where position_id = :id)",
      nativeQuery = true)
  boolean hasValues(UUID id);

  /** The ones among {@code ids} that have at least one monthly value. */
  @Query(
      value = "select distinct position_id from position_values where position_id in (:ids)",
      nativeQuery = true)
  List<UUID> withValues(Collection<UUID> ids);
}
