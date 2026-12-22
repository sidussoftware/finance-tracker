package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.config.ConflictException;
import io.github.sidussoftware.financetracker.config.NotFoundException;
import io.github.sidussoftware.financetracker.transactions.dto.TagRequest;
import io.github.sidussoftware.financetracker.transactions.dto.TagResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TagService {

  private static final String DUPLICATE_NAME = "Esiste già un'etichetta con questo nome.";

  private final TagRepository tags;
  private final JdbcClient jdbc;

  TagService(TagRepository tags, JdbcClient jdbc) {
    this.tags = tags;
    this.jdbc = jdbc;
  }

  @Transactional(readOnly = true)
  Page<TagResponse> list(Pageable pageable) {
    Page<Tag> page = tags.findAll(pageable);
    Map<UUID, Long> counts = UsageCount.byId(tags.transactionCounts(page.map(Tag::getId).toList()));
    return page.map(e -> toResponse(e, counts.getOrDefault(e.getId(), 0L)));
  }

  @Transactional
  TagResponse create(TagRequest request) {
    String name = request.name().strip();
    if (tags.nameExists(name, null)) {
      throw new ConflictException(DUPLICATE_NAME);
    }
    return toResponse(saveCheckingName(new Tag(name)), 0);
  }

  @Transactional
  TagResponse update(UUID id, TagRequest request) {
    Tag tag = tags.findById(id).orElseThrow(NotFoundException::new);
    long count = count(id);
    String name = request.name().strip();
    if (tags.nameExists(name, id)) {
      throw new ConflictException(DUPLICATE_NAME);
    }
    tag.update(name);
    outdateTransactions(id);
    return toResponse(saveCheckingName(tag), count);
  }

  /** The database also takes it off its transactions, which stay. */
  @Transactional
  void delete(UUID id) {
    Tag tag = tags.findById(id).orElseThrow(NotFoundException::new);
    outdateTransactions(id);
    tags.delete(tag);
  }

  /**
   * The tags with these names, ignoring case; the missing ones are created. Names are compared by
   * the database only: Java lower-cases some letters differently.
   */
  List<Tag> findOrCreate(List<String> names) {
    if (names.isEmpty()) {
      return List.of();
    }
    for (String name : names) {
      jdbc.sql(
              """
              insert into tags (id, name) values (:id, :name) on conflict (lower(name)) do nothing
              """)
          .param("id", UuidVersion7Strategy.INSTANCE.generateUuid(null))
          .param("name", name)
          .update();
    }
    return tags.findByNames(names.toArray(String[]::new));
  }

  /**
   * A transaction is saved with its tags' names: a form opened before this change would bring the
   * old name back, so its version must no longer match.
   */
  private void outdateTransactions(UUID tagId) {
    jdbc.sql(
            """
            update transactions set version = version + 1, updated_at = now()
             where id in (select transaction_id from transaction_tags where tag_id = :tagId)
            """)
        .param("tagId", tagId)
        .update();
  }

  private long count(UUID id) {
    return UsageCount.byId(tags.transactionCounts(List.of(id))).getOrDefault(id, 0L);
  }

  /** The unique index also catches two concurrent saves of the same name. */
  private Tag saveCheckingName(Tag tag) {
    try {
      return tags.saveAndFlush(tag);
    } catch (DataIntegrityViolationException ex) {
      if (String.valueOf(ex.getMessage()).contains("uq_tags_name")) {
        throw new ConflictException(DUPLICATE_NAME);
      }
      throw ex;
    }
  }

  private static TagResponse toResponse(Tag e, long count) {
    return new TagResponse(e.getId(), e.getName(), count);
  }
}
