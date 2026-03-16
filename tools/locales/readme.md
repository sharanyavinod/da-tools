# Locales DA Plugin

## Overview

The Locales plugin provides an interface for managing multilingual content across DA sites. It displays all configured languages and locales for a given page, shows their sync status relative to the source language, and provides quick actions to create, edit, and publish translations.

## Features

- **Table View** — A compact list of languages and locales with inline action buttons (Create / Edit / Publish).
- **Visual (Tree) View** — A pannable, zoomable tree that shows the source page at the root with language and locale nodes branching out. Click a card to reveal Edit and Publish actions.
- **Sync Status** — Each page is compared against the source language's `last-modified` timestamp:
  - **In sync** (green) — locale was modified after the source.
  - **Out of sync** (orange) — source is newer than the locale.
  - **Missing** — no page exists yet for that language/locale.
- **AEM Publish Status** — An AEM icon indicates whether the page is live (red) or unpublished (grey). Hover for the last-published timestamp.

## Configuration

The plugin reads language configuration from `/.da/translate.json` on the site (or from a shared global site). This JSON sheet must contain a `languages` tab and a `config` tab.

The `config` tab should include a `source.language` key whose value matches one of the language names in the `languages` tab. This determines which language is treated as the source of truth for sync comparisons.

An optional `?global=/<org>/<site>` query parameter can be appended to load configuration from a central/global site instead of the current one (useful for multi-site setups where a single "global" site holds the translation config).

## Local Development & Testing

### Prerequisites

- [AEM CLI](https://github.com/adobe/helix-cli) installed globally: `npm install -g @adobe/aem-cli`
- Access to a DA site that has a `/.da/translate.json` configuration

### Steps

1. **Start the local dev server** from the `da-tools` project root:

   ```sh
   aem up
   ```

   This serves the project at `https://localhost:3000`.

2. **Configure the DA library sheet** on your test site. In your site's `.da/library` sheet, add a row to the `data` tab pointing to your local dev server:

   | title   | path                                                    | format | icon | experience      | ref   |
   |---------|---------------------------------------------------------|--------|------|-----------------|-------|
   | Locales | https://localhost:3000/tools/locales/locales.html        |        |      | fullsize-dialog | local |

   Setting `ref` to `local` tells DA to load the plugin from localhost.

3. **Open any page** on your DA site in the DA editor (`da.live/edit#/<org>/<site>/<path>`).

4. **Open the Library panel** and select the **Locales** plugin. The tool will load inside a full-size dialog, fetch the translation config, and display the language list.

## Preview / Testing via GitHub Pages

A hosted version of the plugin is deployed automatically to GitHub Pages on every push to `feat/locales`.

**Live URL:** https://sharanyavinod.github.io/da-tools/tools/locales/locales.html

To use it, add the following row to the `data` tab of your site's `.da/library` sheet:

| title   | path                                                                    | format | icon | experience      | ref |
|---------|-------------------------------------------------------------------------|--------|------|-----------------|-----|
| Locales | https://sharanyavinod.github.io/da-tools/tools/locales/locales.html     |        |      | fullsize-dialog |     |

No `ref` value is needed — DA will load the plugin directly from the hosted URL. This is useful for sharing and testing without requiring a local dev server.

### Switching Views

Use the **Table / Visual** toggle at the top of the plugin to switch between the two views. Both views share the same data; only the presentation differs.

## File Structure

```
tools/locales/
├── locales.html          # Entry HTML loaded by DA as a plugin
├── locales.js            # Main NxLocales web component (table view, orchestration)
├── locales.css           # Styles for the table view and shared layout
├── locales-visual.js     # NxLocalesVisual web component (tree/visual view)
├── locales-visual.css    # Styles for the tree/visual view
├── index.js              # Data layer: API calls, config parsing, page status
└── readme.md
```

## Troubleshooting

- **Plugin not loading** — Make sure `aem up` is running and the library sheet `path` points to `https://localhost:3000/tools/locales/locales.html` with `ref` set to `local`.
- **"There was an error fetching languages"** — The `/.da/translate.json` file is missing or unreachable. Verify it exists on the site (or on the global site if using the `?global=` parameter).
- **Languages appear but no status/buttons** — Page data is still loading. Wait for the async status checks to complete; a brief loading state is expected.
- **Edit/Publish buttons do nothing in Visual view** — Ensure the `@locale-edit` and `@locale-publish` event listeners are wired up in `renderVisualView()` inside `locales.js`.
