package io.github.sidussoftware.financetracker.transactions;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

/** An income or an expense: which one, its category says. */
@Entity
@Table(name = "transactions")
class Transaction {

  @Id
  @GeneratedValue
  @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
  private UUID id;

  @Column(name = "booking_date", nullable = false)
  private LocalDate bookingDate;

  @Column(nullable = false, precision = 19, scale = 4)
  private BigDecimal amount;

  @JdbcTypeCode(SqlTypes.CHAR)
  @Column(nullable = false, length = 3)
  private String currency;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "category_id", nullable = false)
  private Category category;

  // In batches: joining a collection would make Hibernate page in memory.
  @ManyToMany
  @JoinTable(
      name = "transaction_tags",
      joinColumns = @JoinColumn(name = "transaction_id"),
      inverseJoinColumns = @JoinColumn(name = "tag_id"))
  @BatchSize(size = 100)
  private Set<Tag> tags = new HashSet<>();

  private String note;

  @Version private long version;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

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

  LocalDate getBookingDate() {
    return bookingDate;
  }

  BigDecimal getAmount() {
    return amount;
  }

  String getCurrency() {
    return currency;
  }

  Category getCategory() {
    return category;
  }

  Set<Tag> getTags() {
    return tags;
  }

  String getNote() {
    return note;
  }

  long getVersion() {
    return version;
  }

  void update(
      LocalDate bookingDate,
      BigDecimal amount,
      String currency,
      Category category,
      Collection<Tag> tags,
      String note) {
    this.bookingDate = bookingDate;
    this.amount = amount;
    this.currency = currency;
    this.category = category;
    this.tags.clear();
    this.tags.addAll(tags);
    this.note = note;
  }
}
