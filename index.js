// @nera-static/plugin-link-attributes — attributes such as target="_blank"
// on every external link, and a hidden hint on those that open in a new tab.
//
// `getMetaData` reads config/link-attributes.yaml from the site and adds the
// attributes listed there to each external link in every page's content, plus
// the `new_tab_hint` in the page's language when the link opens in a new tab.
// Without the file, or without either key in it, the pages pass through
// untouched.
import { localize, pageLang } from '@nera-static/plugin-utils/lang'
import { createLogger } from '@nera-static/plugin-utils/log'
import { addAttributes, parseAttribute } from './src/attributes.js'
import { loadConfig } from './src/config.js'

const log = createLogger('plugin-link-attributes')

export function getMetaData({ app = {}, pagesData = [] } = {}) {
    const config = loadConfig({ app, warn: log.warn })
    if (config.attributes.length === 0 && config.new_tab_hint === null) return pagesData

    const attributes = config.attributes.map(parseAttribute)
    return pagesData.map((page) => {
        // No fallback language: a hint in another language would be read out wrongly.
        const hint = localize(config.new_tab_hint, pageLang(page.meta, app))
        if (attributes.length === 0 && hint === null) return page
        return { ...page, content: addAttributes(page.content, attributes, hint) }
    })
}
