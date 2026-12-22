package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.config.ConflictException;
import io.github.sidussoftware.financetracker.config.NotFoundException;
import io.github.sidussoftware.financetracker.transactions.dto.CategoryRequest;
import io.github.sidussoftware.financetracker.transactions.dto.CategoryResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CategoryService {

  private static final String DUPLICATE_NAME = "Esiste già una categoria con questo nome.";

  private final CategoryRepository categories;

  CategoryService(CategoryRepository categories) {
    this.categories = categories;
  }

  @Transactional(readOnly = true)
  Page<CategoryResponse> list(Pageable pageable) {
    Page<Category> page = categories.findAll(pageable);
    Map<UUID, Long> counts =
        UsageCount.byId(categories.transactionCounts(page.map(Category::getId).toList()));
    return page.map(e -> toResponse(e, counts.getOrDefault(e.getId(), 0L)));
  }

  @Transactional
  CategoryResponse create(CategoryRequest request) {
    String name = request.name().strip();
    if (categories.nameExists(request.type().name(), name, null)) {
      throw new ConflictException(DUPLICATE_NAME);
    }
    return toResponse(saveCheckingName(new Category(name, request.type())), 0);
  }

  @Transactional
  CategoryResponse update(UUID id, CategoryRequest request) {
    Category category = categories.findById(id).orElseThrow(NotFoundException::new);
    long count = count(id);
    if (request.type() != category.getType() && count > 0) {
      throw new ConflictException("Il tipo non si può cambiare: la categoria ha dei movimenti.");
    }
    String name = request.name().strip();
    if (categories.nameExists(request.type().name(), name, id)) {
      throw new ConflictException(DUPLICATE_NAME);
    }
    category.update(name, request.type());
    return toResponse(saveCheckingName(category), count);
  }

  @Transactional
  void delete(UUID id) {
    Category category = categories.findById(id).orElseThrow(NotFoundException::new);
    if (count(id) > 0) {
      throw new ConflictException(
          "La categoria ha dei movimenti: spostali prima in un'altra categoria.");
    }
    categories.delete(category);
  }

  private long count(UUID id) {
    return UsageCount.byId(categories.transactionCounts(List.of(id))).getOrDefault(id, 0L);
  }

  /** The unique index also catches two concurrent saves of the same name. */
  private Category saveCheckingName(Category category) {
    try {
      return categories.saveAndFlush(category);
    } catch (DataIntegrityViolationException ex) {
      if (String.valueOf(ex.getMessage()).contains("uq_categories_type_name")) {
        throw new ConflictException(DUPLICATE_NAME);
      }
      throw ex;
    }
  }

  private static CategoryResponse toResponse(Category e, long count) {
    return new CategoryResponse(e.getId(), e.getName(), e.getType(), count);
  }
}
