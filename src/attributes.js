// The feature: every external link of a page's HTML gets the configured
// attributes it does not carry yet. A link is external when its `href` starts
// with `http` or `www`; that rule and the `attributes` config key are the
// plugin's public contract.
import { load } from 'cheerio'

const EXTERNAL_LINKS = 'a[href^="http"], a[href^="www"]'

// What HTML allows in an attribute name: no whitespace, control character,
// quote, `>`, `/` or `=`.
const ATTRIBUTE_NAME = /^[^\s"'>/=\p{Cc}]+$/u

/**
 * One `attributes` entry as name and value: `target="_blank"` →
 * `{ name: 'target', value: '_blank' }`. The entry is split on its first `=`
 * only, so a value may contain `=` itself (a query string, a `data-*`
 * payload); one double quote at each end of the value is dropped. An entry
 * without `=` has the value `true`.
 * @param {string} entry
 * @returns {{ name: string, value: string | true } | null} null when the name
 *   cannot be an HTML attribute name
 */
export function parseAttribute(entry) {
    const eq = entry.indexOf('=')
    const name = eq === -1 ? entry : entry.slice(0, eq)
    if (!ATTRIBUTE_NAME.test(name)) return null
    return { name, value: eq === -1 ? true : entry.slice(eq + 1).replace(/^"|"$/g, '') }
}

/**
 * `html` with each attribute set on every external link that has no value
 * for it yet; internal links are left alone. The HTML is parsed as a
 * fragment, so no `<html>`, `<head>` or `<body>` is wrapped around it.
 * @param {string} html a page's rendered content
 * @param {Array<{ name: string, value: string | true }>} attributes
 * @returns {string}
 */
export function addAttributes(html, attributes) {
    const $ = load(html, null, false)

    $(EXTERNAL_LINKS).each((_, el) => {
        const $el = $(el)
        for (const { name, value } of attributes) {
            if (!$el.attr(name)) $el.attr(name, value)
        }
    })

    return $.html()
}
