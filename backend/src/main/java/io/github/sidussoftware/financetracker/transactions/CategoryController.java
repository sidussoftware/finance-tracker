package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.transactions.dto.CategoryRequest;
import io.github.sidussoftware.financetracker.transactions.dto.CategoryResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

  private final CategoryService categories;

  CategoryController(CategoryService categories) {
    this.categories = categories;
  }

  @GetMapping
  Page<CategoryResponse> list(@PageableDefault(size = 100, sort = "name") Pageable pageable) {
    return categories.list(pageable);
  }

  @PostMapping
  ResponseEntity<CategoryResponse> create(@Valid @RequestBody CategoryRequest request) {
    CategoryResponse created = categories.create(request);
    return ResponseEntity.created(URI.create("/api/v1/categories/" + created.id())).body(created);
  }

  @PutMapping("/{id}")
  CategoryResponse update(@PathVariable UUID id, @Valid @RequestBody CategoryRequest request) {
    return categories.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable UUID id) {
    categories.delete(id);
  }
}
