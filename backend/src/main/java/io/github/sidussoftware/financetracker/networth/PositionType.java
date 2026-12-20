package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.networth.EntryMode.QUANTITY_PRICE;
import static io.github.sidussoftware.financetracker.networth.EntryMode.TOTAL;

/**
 * Position types in display order; the entry mode derives from the type (spec), it is not stored.
 */
public enum PositionType {
  CONTO(TOTAL),
  ETF(QUANTITY_PRICE),
  AZIONI(QUANTITY_PRICE),
  FONDI(QUANTITY_PRICE),
  CRYPTO(QUANTITY_PRICE),
  PREVIDENZA_3A(TOTAL),
  CASSA_PENSIONE(TOTAL),
  IMMOBILI(TOTAL),
  ALTRO(TOTAL);

  private final EntryMode entryMode;

  PositionType(EntryMode entryMode) {
    this.entryMode = entryMode;
  }

  public EntryMode entryMode() {
    return entryMode;
  }
}
