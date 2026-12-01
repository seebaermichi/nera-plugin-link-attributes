// The plugin's config: config/link-attributes.yaml in the site, every key
// optional. The readers of @nera-static/plugin-utils/config merge the file
// over defaults() key by key and warn about an unknown key or a bad value,
// which then keeps its default rather than failing the build.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isText } from '@nera-static/plugin-utils/values'
import { parseAttribute } from './attributes.js'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'link-attributes'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

// No attributes by default: without a config file the plugin changes no page.
const DEFAULTS = Object.freeze({
    attributes: [],
})

// A single string is a one-item list. An entry that is no text, or whose name
// cannot be an HTML attribute name, is dropped; one warning names them all.
function readAttributes(value, current, reader) {
    const list = typeof value === 'string' ? [value] : value
    if (!Array.isArray(list)) return reader.bad('attributes', value, current)
    const attributes = []
    const dropped = []
    for (const entry of list) {
        if (isText(entry) && parseAttribute(entry.trim())) attributes.push(entry.trim())
        else dropped.push(reader.show(entry))
    }
    if (dropped.length > 0) {
        reader.warn(
            `ignoring attributes entries that are no attribute such as target="_blank": ${dropped.join(', ')}`,
        )
    }
    return attributes
}

const READERS = {
    attributes: readAttributes,
}

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/link-attributes.yaml: defaults() with every
 * valid key of `raw` over it. Pure apart from warnings; `normalizeConfig({})`
 * is the full default config.
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{ attributes: string[] }}
 */
export function normalizeConfig(raw, { warn } = {}) {
    return createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn }).normalize(raw)
}

/**
 * The site's config: config/link-attributes.yaml below `cwd`, in
 * `app.folders.config` when the site moved its config folder. Called inside
 * the hook, not at module scope, so each build (and each test) sees the
 * current file.
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {ReturnType<typeof normalizeConfig>}
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    return normalizeConfig(loadPluginConfig(CONFIG_NAME, { cwd, app }), { warn })
}
