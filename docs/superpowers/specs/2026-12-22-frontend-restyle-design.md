# Frontend Restyle — Design

Date: 2026-12-22 · Status: approved in conversation

## Intent

Give the app a finished look before "Entrate e uscite" adds more screens. Layout and visual style come from the
owner's other app, <https://github.com/LuuckA21/finance-tracker> (read at `a875036`): **frontend look only**, nothing
else from that repository.

## Goals

- **Navigation:** sidebar on desktop; on phones a top bar with a menu button. Items, each with an icon: Patrimonio,
  Inserisci mese, Posizioni, Movimenti, Report, Impostazioni; Esci at the bottom.
- **Login:** centred card with an icon.
- **Patrimonio:** card with the large total, its delta and the chart over time; composition, positions and trend by
  type in further cards.
- **Inserisci mese:** same table and behaviour, new look.
- **Posizioni:** one card per type, rows with Modifica / Archivia / Elimina; "Nuova posizione" opens in a dialog.
- **Dark theme:** follows the device, charts included, with no switch.
- Common parts (button, card, field, dialog, table) defined once.

## Non-goals

Search, home page, position detail page, theme switch, any new data or function. The backend does not change.

## Constraints

- WCAG 2.2 AA (standard 11). Some reference colours miss it (small grey text 3.5:1, active menu item 3.8:1, white on
  the dark theme's button 3.6:1), so those are shifted slightly.
- No page wider than the screen from 320 px up. UI copy Italian only.

## Approaches

1. **Tailwind + Lucide icons, as in the reference — chosen.** The reference's style carries over almost literally, also
   for the coming screens. Costs three dependencies and rewritten page markup.
2. **Plain CSS with the same colours.** No styling dependency and less markup to touch, but every future screen has to
   be translated by hand.

## Left to the builder

Spacing and sizes within the reference's style; how the parts are split into components.
