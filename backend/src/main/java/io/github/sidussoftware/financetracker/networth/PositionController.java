package io.github.sidussoftware.financetracker.networth;

import io.github.sidussoftware.financetracker.networth.dto.CreatePositionRequest;
import io.github.sidussoftware.financetracker.networth.dto.PositionResponse;
import io.github.sidussoftware.financetracker.networth.dto.UpdatePositionRequest;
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
@RequestMapping("/api/v1/positions")
class PositionController {

  private final PositionService positions;

  PositionController(PositionService positions) {
    this.positions = positions;
  }

  @GetMapping
  Page<PositionResponse> list(@PageableDefault(size = 100, sort = "name") Pageable pageable) {
    return positions.list(pageable);
  }

  @PostMapping
  ResponseEntity<PositionResponse> create(@Valid @RequestBody CreatePositionRequest request) {
    PositionResponse created = positions.create(request);
    return ResponseEntity.created(URI.create("/api/v1/positions/" + created.id())).body(created);
  }

  @PutMapping("/{id}")
  PositionResponse update(
      @PathVariable UUID id, @Valid @RequestBody UpdatePositionRequest request) {
    return positions.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete(@PathVariable UUID id) {
    positions.delete(id);
  }
}
