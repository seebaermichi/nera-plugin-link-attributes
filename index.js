// @nera-static/plugin-link-attributes — attributes such as target="_blank"
// on every external link.
//
// `getMetaData` reads config/link-attributes.yaml from the site and adds the
// attributes listed there to each external link in every page's content.
// Without the file, or without `attributes` in it, the pages pass through
// untouched.
import { createLogger } from '@nera-static/plugin-utils/log'
import { addAttributes, parseAttribute } from './src/attributes.js'
import { loadConfig } from './src/config.js'

const log = createLogger('plugin-link-attributes')

export function getMetaData({ app = {}, pagesData = [] } = {}) {
    const config = loadConfig({ app, warn: log.warn })
    if (config.attributes.length === 0) return pagesData

    const attributes = config.attributes.map(parseAttribute)
    return pagesData.map((page) => ({ ...page, content: addAttributes(page.content, attributes) }))
}
