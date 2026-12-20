package io.github.sidussoftware.financetracker.networth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "positions")
class Position {

  @Id
  @GeneratedValue
  @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
  private UUID id;

  @Column(nullable = false, length = 100)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private PositionType type;

  @JdbcTypeCode(SqlTypes.CHAR)
  @Column(nullable = false, length = 3)
  private String currency;

  @Column(nullable = false)
  private boolean archived;

  @Version private long version;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  protected Position() {}

  Position(String name, PositionType type, String currency) {
    this.name = name;
    this.type = type;
    this.currency = currency;
  }

  @PrePersist
  void onCreate() {
    createdAt = updatedAt = Instant.now();
  }

  @PreUpdate
  void onUpdate() {
    updatedAt = Instant.now();
  }

  UUID getId() {
    return id;
  }

  String getName() {
    return name;
  }

  PositionType getType() {
    return type;
  }

  String getCurrency() {
    return currency;
  }

  boolean isArchived() {
    return archived;
  }

  long getVersion() {
    return version;
  }

  void update(String name, PositionType type, String currency, boolean archived) {
    this.name = name;
    this.type = type;
    this.currency = currency;
    this.archived = archived;
  }
}
