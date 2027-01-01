# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.2.1] - 2027-01-01

### Changed

-   The HTML is read and written with `parse5`, through `@nera-static/plugin-utils/dom` (`^1.20.0`), instead of `cheerio`, whose current release depends on a vulnerable `domutils`. The output is unchanged, except that `<` and `>` in attribute values are written as `&lt;` and `&gt;`, which browsers read the same way.

### Fixed

-   An SVG link with both `href` and `xlink:href` keeps both, and `href` decides whether it is external. Before, one of the two was lost.

## [3.2.0] - 2026-12-27

### Added

-   Config key `new_tab_hint`: a visually hidden text, such as `(opens in new tab)`, at the end of every external link whose `target` is `_blank`, so screen reader users know before they follow it (WCAG technique G201). One text for every language, or a map language → text; a page whose language is not in the map gets no hint. The text is a `<span class="nera-new-tab-hint">` that hides itself, so the site needs no CSS, and `@nera-static/plugin-search` does not index it. Without the key the output is unchanged.

### Changed

-   The shipped `config/link-attributes.yaml` sets `new_tab_hint` for English and German. `nera add link-attributes` copies it only into a site that has no such file, so existing sites stay as they are until they add the key.
-   `@nera-static/plugin-utils` is `^1.15.0` (was `^1.14.0`).

## [3.1.0] - 2026-12-21

### Changed

-   `@nera-static/plugin-utils` is `^1.14.0` (was `^1.10.0`). The plugin's behaviour and output are unchanged.

## [3.0.0] - 2026-12-01

### Removed

-   **BREAKING**: the command `nera-link-attributes` (`bin/publish-config.js`) and the npm script `publish-config`. `nera add link-attributes` copies `config/link-attributes.yaml` into a site that has none, so the plugin needs no command of its own, and no other Nera plugin without templates ships one.

### Changed

-   Requires Node.js 22.12.0 or later (`engines` was `>=20.18.1`). This documents the real floor: `@nera-static/core`, which the plugin runs in, already requires it. `@nera-static/plugin-utils` is `^1.10.0` (was `^1.2.0`).
-   An `attributes` entry that is not a string (`- 3`) no longer stops the build with `attr.indexOf is not a function`; it is dropped with a warning and the other entries are applied. The same goes for `attributes` written as a single string (`attributes: target="_blank"`), which failed with `attributes.forEach is not a function` and now counts as a one-item list.
-   An entry whose name cannot be an HTML attribute name (a space, quote, `>`, `/` or nothing before the `=`, as in `class name="x"` or `a>b=1`) is dropped with a warning. It used to be written into every external link as it stood, which could break the link's markup. Surrounding whitespace of an entry is dropped.
-   The package entry exports only the hook `getMetaData`; the logic lives in `src/`. The rule for which links count as external, the form of the entries and the HTML written for every valid config are unchanged.
-   The package description says "static site generator" (was "static side generator").
-   README follows the outline every Nera plugin README uses: a key table under Configuration, the sections "Which links are changed", "Plugin order", "Generated Output", "Warnings" and "Known limitations", no Author and Links sections.
-   Internal: the tests use `@nera-static/test-utils` and build a site through `@nera-static/core`, and `npm run lint` runs `nera-stan`. `npm test` now runs the suite once; `npm run test:watch` watches. No test writes into the repository any more.

### Added

-   Config checks: an unknown key (`attribute:`, also a name every JavaScript object inherits such as `constructor:`), `attributes` that is neither a list nor a string, and a file that is no mapping each print a warning naming `config/link-attributes.yaml`, and no attribute is added. Before, such a file was ignored without a word. Warnings go through the shared Nera logger: `⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring unknown key "attribute"`.
-   `config/link-attributes.yaml` is read from the config folder Nera passes to the plugin (`app.folders.config`), `config/` by default. The plugin used to read `config/` only.

### Migration from v2.x

1.  Update Node.js to 22.12.0 or later if the site still builds on Node 20.
2.  Replace the command in your notes and scripts. A site that already has `config/link-attributes.yaml` needs nothing else: the file and its `attributes` key work as before.

    ```bash
    # before
    npx nera-link-attributes
    npm run publish-config

    # after: installs the plugin and copies the config when the site has none
    nera add link-attributes
    ```

    There is no replacement for `npx nera-link-attributes --force`. To go back to the shipped defaults, copy the file by hand:

    ```bash
    cp node_modules/@nera-static/plugin-link-attributes/config/link-attributes.yaml config/link-attributes.yaml
    ```

3.  Build once and read the warnings. An entry or key the plugin ignored silently, or wrote as broken markup, is now named in the build log.

## [2.1.1] - 2026-07-23

### Fixed

-   **attribute values containing `=` are no longer truncated.** The parser
    split each entry on **every** `=` (`attr.split('=')`) and kept only the
    first two fields, so a value with a query string or `data-*` payload lost
    everything after its first `=` —
    `data-track="src=nav&type=ext"` became `data-track="src"`. It now splits on
    the first `=` only, so the whole value is preserved. Attributes whose value
    contains no `=` (including both shipped defaults) are unaffected

### Changed

-   added a `## 🤝 Contributing` section linking the Nera contributing guide
-   Development section now uses `npx vitest run` and notes that `npm test` is
    watch mode
-   Compatibility now states the `@nera-static/plugin-utils` range (`^1.2.0`)

## [2.1.0] - 2026-07-20

### Added

-   `--force` flag on `nera-link-attributes`, to replace an existing
    `config/link-attributes.yaml` with a fresh copy of the shipped defaults.
    Without it the command still skips, as before, and now says so

### Fixed

-   **no longer crashes the build when `config/link-attributes.yaml` is
    absent.** The guard was `if (!config)`, but `getConfig` returns `{}` for a
    missing file, so it never fired and execution reached
    `config.attributes.forEach` with `attributes` undefined —
    `TypeError: Cannot read properties of undefined (reading 'forEach')`. It
    only threw once a page actually contained an external link, so it looked
    intermittent: a site built fine until someone added an outbound link.
    Pages now pass through unchanged when no attributes are configured, which
    is what the dead guard had always intended

### Changed

-   configuration is read inside `getMetaData` rather than at module load, so
    edits to `config/link-attributes.yaml` take effect without a restart
-   `@nera-static/plugin-utils` range raised from `^1.0.3` to `^1.2.0`, in line
    with the rest of the plugin fleet
-   **`engines.node` corrected from `>=18` to `>=20.18.1`.** This is not a drop
    of Node 18 support — it documents that support has not existed in practice.
    `cheerio` is a runtime dependency here, and every current cheerio 1.x pulls
    in an `undici` that needs a global `File` (Node 20+), so on Node 18 the
    plugin fails to load with `ReferenceError: File is not defined`. Nera
    catches that and continues, so the build *succeeds* with external links
    left unprocessed — a silent wrong result rather than an error. Verified on
    Node 18.20.8. Pinning cheerio does not avoid it: `cheerio@1.1.0` fails
    identically despite advertising `>=18.17`
-   publishing the config is now documented as **optional**, and the README no
    longer implies the build depends on it
-   fixed an invalid `npx` invocation in the README; the command is
    `npx nera-link-attributes`

## [2.0.4] - 2025-07-21

### Fixed

-   🐛 Fixed runtime error due to missing `cheerio` dependency in consuming projects

### Changed

-   🔧 Moved `cheerio` from `devDependencies` to `dependencies` in `package.json` to ensure it's available at runtime

## [2.0.3] - 2025-07-21

### Added

-   Do not wrapp html, head and body around html automatically

### Changed

-   cheerio load

### Fixed

-   unwanted html head and body around html if not present

## [2.0.2] - 2025-07-21

### Added

-   config directory to files

### Changed

-   package.json files property

### Fixed

-   command to publish config file

## [2.0.1] - 2025-07-19

### Added

-   Complete CHANGELOG.md with full version history
-   Enhanced package.json keywords for better discoverability
-   Compatibility section in README.md

### Changed

-   Updated tests to use `getMetaData` instead of `getAppData`
-   Improved documentation structure and clarity
-   Enhanced development and deployment information
-   Full compatibility with Nera v4.1.0+ plugin architecture
-   Optimized for parallel plugin loading performance
-   Enhanced test coverage and reliability

### Fixed

-   Corrected plugin API usage from `getAppData` to `getMetaData`
-   All tests now pass with the correct API

## [2.0.0] - 2025-07-19

### Added

-   Support for Nera's enhanced plugin architecture
-   Improved error handling and logging compatibility
-   Full compatibility with Nera's parallel plugin loading

### Changed

-   **BREAKING**: Updated for compatibility with Nera v4.0.0+
-   **BREAKING**: Requires Node.js >= 18
-   **BREAKING**: Migrated from `getAppData` to `getMetaData` API
-   Updated dependencies to latest versions
-   Enhanced test coverage and reliability
-   Improved documentation and development setup
-   Compatible with Nera's new plugin data merging system
-   Uses `getMetaData()` for processing page content
-   Enhanced development tooling with Husky and ESLint

Versions before 2.0.0 are not listed one by one. They already had what 2.0.0 builds on: attributes such as `target="_blank"` and `rel="noopener"` added to `http` and `www.` links, HTML parsing with cheerio, the attribute list in a YAML config file, and a command that published that file.

[2.0.1]: https://github.com/seebaermichi/nera-plugin-link-attributes/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/seebaermichi/nera-plugin-link-attributes/compare/v1.0.0...v2.0.0
