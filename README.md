# @nera-static/plugin-link-attributes

[![Test](https://github.com/seebaermichi/nera-plugin-link-attributes/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-link-attributes/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-link-attributes)](https://www.npmjs.com/package/@nera-static/plugin-link-attributes)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site generator that adds attributes to the external links in your pages, such as `target="_blank"` and `rel="noopener noreferrer"`, so they open in a new tab without you touching the Markdown.

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

-   Adds the attributes you list to every link whose `href` starts with `http` or `www`
-   Leaves internal links alone
-   Never overwrites an attribute a link already has
-   Any attribute works: `target`, `rel`, `class`, `data-*`, `aria-*`
-   Parses the HTML with [cheerio](https://cheerio.js.org) instead of regular expressions
-   Runs at build time, so no script is loaded in the browser

## 🚀 Installation

```bash
nera add link-attributes
```

`nera add` installs the package and copies `config/link-attributes.yaml` into your site when it has none. By hand:

```bash
npm install @nera-static/plugin-link-attributes
```

and create `config/link-attributes.yaml` yourself (see [Configuration](#️-configuration)). Without that file the plugin changes nothing.

Nera detects the plugin and applies it during `nera build`.

## 🧩 Usage

With the config file `nera add` copies:

```yaml
# config/link-attributes.yaml
attributes:
  - target="_blank"
  - rel="noopener noreferrer"
```

a link in a page's Markdown

```markdown
[Example](https://example.com)
```

is built as

```html
<a href="https://example.com" target="_blank" rel="noopener noreferrer">Example</a>
```

There is nothing to include in a template.

## ⚙️ Configuration

`config/link-attributes.yaml` has one key. The package ships the file with the two attributes above (`node_modules/@nera-static/plugin-link-attributes/config/link-attributes.yaml`, the file `nera add link-attributes` copies); Nera reads the copy in your site and never merges the two.

```yaml
attributes:
  - target="_blank"
  - rel="noopener noreferrer"
```

| Key | Type | Default | Invalid value |
| --- | --- | --- | --- |
| `attributes` | list of strings | `[]` (no attribute, pages stay as they are) | a single string is a one-item list; an entry that is no attribute is dropped with a warning; any other type → warning, default used |

Each entry is one attribute, written as in HTML:

-   `name="value"` or `name=value`. The entry is split at its first `=`, so the value may contain `=` itself (`data-track="src=nav&type=ext"`), and one double quote at each end of the value is dropped.
-   `name` alone is written as `name="true"`.
-   The name must be a valid HTML attribute name: no space, quote, `>`, `/` or `=`. `class name="x"` is therefore no attribute; write one entry per attribute.

In YAML, quote an entry that contains `: ` or starts with a quote: `- 'title="External: opens in a new tab"'`.

A key left empty (`attributes:`) keeps its default. An unknown key prints a warning and is ignored. The file is read from the site's config folder as Nera passes it to the plugin (`app.folders.config`), `config/` by default.

## Which links are changed

-   A link counts as external when its `href` starts with `http` or `www`. Everything else is left alone: `/about.html`, `#top`, `mailto:`, `tel:`.
-   An attribute is added only when the link has no value for it. `<a href="https://example.com" target="_self">` keeps `target="_self"` and still gets the other attributes.
-   The plugin works on each page's content, the HTML of your Markdown. Links in layouts and other Pug templates are not touched.

## Plugin order

Plugins run in the order `start:` → alphabetical → `end:`, from `config/plugin-order.yaml`. Content or pages that a plugin running after this one adds are not processed. Run it at the end then:

```yaml
# config/plugin-order.yaml
plugin-order:
    - end:
          - plugin-link-attributes
```

## 📊 Generated Output

The plugin writes no `app.*` or `meta.*` key. It replaces `content` of every page with the same HTML in which the external links carry the configured attributes:

```html
<!-- before -->
<p>See <a href="https://example.com">Example</a> and <a href="/about.html">About</a>.</p>

<!-- after -->
<p>See <a href="https://example.com" target="_blank" rel="noopener noreferrer">Example</a> and <a href="/about.html">About</a>.</p>
```

Without `config/link-attributes.yaml`, or with an empty `attributes` list, the pages pass through untouched.

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring attributes entries that are no attribute such as target="_blank": 3, "class name=x"
⚠️ plugin-link-attributes: config/link-attributes.yaml: invalid attributes {"target":"_blank"}, using []
⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring unknown key "attribute"
⚠️ plugin-link-attributes: config/link-attributes.yaml: expected a mapping at the top level, using defaults
```

The valid entries of a list are still applied.

## Known limitations

-   The check for `http` and `www` is a plain prefix match and case-sensitive: `HTTPS://example.com` and the protocol-relative `//example.com` are not changed, and a link to your own site written as an absolute URL (`https://your-domain.com/about.html`) counts as external.
-   An attribute that is present but empty (`target=""`) counts as missing and is filled.
-   Every external link gets the same attributes. There is no rule per domain or per link.

## 🧩 Compatibility

-   **Nera** (`@nera-static/core`): any 4.x; 4.2.0 or later for `config/plugin-order.yaml`.
-   **Node.js**: 22.12.0 or later, like `@nera-static/core`.
-   **`@nera-static/plugin-utils`**: `^1.10.0`, which brings the shared config reader and logger.
-   **Plugin API**: `getMetaData()` rewrites each page's `content`.

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode. `npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan), the Nera style check. The integration tests build throwaway sites with the real `@nera-static/core` in a temp directory.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the `attributes` key, the form of its entries and the rule for which links count as external as public contract, so changing any of them is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
