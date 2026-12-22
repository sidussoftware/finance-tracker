package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.transactions.dto.TransactionFilter;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionRequest;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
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
@RequestMapping("/api/v1/transactions")
class TransactionController {

  private final TransactionService transactions;

  TransactionController(TransactionService transactions) {
    this.transactions = transactions;
  }

  @GetMapping
  Page<TransactionResponse> list(
      TransactionFilter filter,
      @PageableDefault(size = 50, sort = "bookingDate", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return transactions.list(filter, pageable);
  }

  @GetMapping("/{id}")
  TransactionResponse read(@PathVariable UUID id) {
    return transactions.read(id);
  }

  @PostMapping
  ResponseEntity<TransactionResponse> create(@Valid @RequestBody TransactionRequest request) {
    TransactionResponse created = transactions.create(request);
    return ResponseEntity.created(URI.create("/api/v1/transactions/" + created.id())).body(created);
  }

  @PutMapping("/{id}")
  TransactionResponse update(
      @PathVariable UUID id, @Valid @RequestBody TransactionRequest request) {
    return transactions.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable UUID id) {
    transactions.delete(id);
  }
}
