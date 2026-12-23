# Changelog

All notable changes to this project. Format: [Keep a Changelog](https://keepachangelog.com/),
versions: [SemVer](https://semver.org/). The `## [X.Y.Z]` section of a version becomes its
GitHub Release notes (see `.github/workflows/release.yml`), so write it for users.

## [Unreleased]

## [0.1.0] - 2026-12-23

First release.

### Added
- Login for the single owner account, with the session kept across restarts.
- Navigation: Patrimonio, Movimenti, Report, Impostazioni.
- Daily ECB exchange rates (full history since 1999) and the list of usable currencies.
- Net worth: positions (accounts, ETFs, shares, funds, crypto, pillar 3a, pension fund, real estate, other)
  in any currency with ECB rates.
- Net worth: monthly values, pre-filled from the last month, converted to CHF, with the change from the
  month before.
- Net worth: overview with the total over time, the composition by type and the history by type, each
  chart with a table of the same data.
- Income and expenses: transactions in any currency with ECB rates, with category, tags and note, and
  filters by period, type, category and tag.
- Reports in CHF: income and expenses by month, by category and by tag.
- Settings: manage categories and tags.
- Look: sidebar navigation (menu on phones), cards, and a dark theme that follows the device.
