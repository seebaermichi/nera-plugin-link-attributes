// The feature: every external link of a page's HTML gets the configured
// attributes it does not carry yet and, when a hint is given, a visually hidden
// text if it opens in a new tab. A link is external when its `href` starts with
// `http` or `www`; that rule, the config keys and the class of the hint are the
// plugin's public contract.
import { load } from 'cheerio'

const EXTERNAL_LINKS = 'a[href^="http"], a[href^="www"]'

// Hides the hint from view but not from screen readers, without any CSS in the
// site. `data-search-ignore` keeps it out of the index of plugin-search.
const HINT_ATTRIBUTES = {
    class: 'nera-new-tab-hint',
    'data-search-ignore': '',
    style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap',
}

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

// Text as a reader gets it: a line break in the Markdown source is a space.
const collapse = (text) => text.replace(/\s+/g, ' ')

// HTML compares the keyword `_blank` without regard to case.
const opensNewTab = ($link) => $link.attr('target')?.toLowerCase() === '_blank'

/**
 * `html` with each attribute set on every external link that has no value
 * for it yet; internal links are left alone. With a `hint`, every external
 * link whose `target` is then `_blank` ends with it as visually hidden text,
 * unless the link's text already contains it. The HTML is parsed as a
 * fragment, so no `<html>`, `<head>` or `<body>` is wrapped around it.
 * @param {string} html a page's rendered content
 * @param {Array<{ name: string, value: string | true }>} attributes
 * @param {string | null} [hint] plain text in the page's language
 * @returns {string}
 */
export function addAttributes(html, attributes, hint = null) {
    const $ = load(html, null, false)

    $(EXTERNAL_LINKS).each((_, el) => {
        const $el = $(el)
        for (const { name, value } of attributes) {
            if (!$el.attr(name)) $el.attr(name, value)
        }
        if (hint && opensNewTab($el) && !collapse($el.text()).includes(collapse(hint))) {
            // The leading space separates the hint from the link's own text.
            $el.append($('<span></span>').attr(HINT_ATTRIBUTES).text(` ${hint}`))
        }
    })

    return $.html()
}
