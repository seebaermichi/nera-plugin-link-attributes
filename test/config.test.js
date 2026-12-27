import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { defaults, loadConfig, normalizeConfig } from '../src/config.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-link-attributes')
const normalize = (raw) => normalizeConfig(raw, { warn })

const PREFIX = '⚠️ plugin-link-attributes: config/link-attributes.yaml: '

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('adds no attribute and no hint by default', () => {
        expect(defaults()).toEqual({ attributes: [], new_tab_hint: null })
    })

    it('accepts a list of attributes as written', () => {
        const attributes = ['target="_blank"', 'rel="noopener noreferrer"', 'data-track="src=nav&type=ext"', 'download']

        expect(normalize({ attributes })).toEqual({ ...defaults(), attributes })
        expect(warnings()).toEqual([])
    })

    it('treats a key present but empty like an absent key', () => {
        expect(normalize({ attributes: null })).toEqual(defaults())
        expect(normalize({ attributes: [] })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('treats a single string as a one-item list', () => {
        expect(normalize({ attributes: 'target="_blank"' }).attributes).toEqual(['target="_blank"'])
        expect(warnings()).toEqual([])
    })

    it('trims the entries', () => {
        expect(normalize({ attributes: ['  rel="nofollow" '] }).attributes).toEqual(['rel="nofollow"'])
        expect(warnings()).toEqual([])
    })

    it('drops entries that are no text, with one warning naming them', () => {
        expect(normalize({ attributes: ['target="_blank"', 3, '', '  ', null, { rel: 'x' }, true] }).attributes)
            .toEqual(['target="_blank"'])
        expect(warnings()).toEqual([
            `${PREFIX}ignoring attributes entries that are no attribute such as target="_blank": ` +
                '3, "", "  ", null, {"rel":"x"}, true',
        ])
    })

    it('drops entries whose name cannot be an HTML attribute name', () => {
        expect(normalize({ attributes: ['a b=1', '=x', 'a>b=1', 'rel=nofollow'] }).attributes).toEqual(['rel=nofollow'])
        expect(warnings()).toEqual([
            `${PREFIX}ignoring attributes entries that are no attribute such as target="_blank": ` +
                '"a b=1", "=x", "a>b=1"',
        ])
    })

    it('falls back to no attributes for a value that is neither a string nor a list', () => {
        expect(normalize({ attributes: { target: '_blank' } })).toEqual(defaults())
        expect(normalize({ attributes: 42 })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}invalid attributes {"target":"_blank"}, using []`,
            `${PREFIX}invalid attributes 42, using []`,
        ])
    })

    it('warns about unknown keys and a non-mapping top level', () => {
        expect(normalize({ attribute: ['rel=nofollow'] })).toEqual(defaults())
        expect(warnings()).toEqual([`${PREFIX}ignoring unknown key "attribute"`])
        expect(normalize(['target="_blank"'])).toEqual(defaults())
        expect(normalize('target="_blank"')).toEqual(defaults())
        expect(warnings()).toHaveLength(3)
        expect(warnings()[1]).toBe(`${PREFIX}expected a mapping at the top level, using defaults`)
    })

    it('warns about keys every object inherits, such as constructor, as unknown', () => {
        expect(normalize({ constructor: 'x', toString: 'y' })).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}ignoring unknown key "constructor"`,
            `${PREFIX}ignoring unknown key "toString"`,
        ])
    })

    it('hands out a fresh default config on every call', () => {
        defaults().attributes.push('rel=nofollow')
        expect(defaults().attributes).toEqual([])
        expect(normalize({}).attributes).toEqual([])
    })
})

describe('normalizeConfig: new_tab_hint', () => {
    const hint = (value) => normalize({ new_tab_hint: value }).new_tab_hint

    it('accepts one text or a map language → text, trimmed', () => {
        expect(hint(' (opens in new tab) ')).toBe('(opens in new tab)')
        expect(hint({ en: '(opens in new tab)', de: ' (öffnet in neuem Tab) ' })).toEqual({
            en: '(opens in new tab)',
            de: '(öffnet in neuem Tab)',
        })
        expect(warnings()).toEqual([])
    })

    it('stays off for an empty key and an empty map', () => {
        expect(hint(null)).toBeNull()
        expect(hint({})).toBeNull()
        expect(warnings()).toEqual([])
    })

    it('drops map entries that are no text, with a warning each', () => {
        expect(hint({ en: '(opens in new tab)', de: 3, es: ' ', fr: null })).toEqual({ en: '(opens in new tab)' })
        expect(warnings()).toEqual([
            `${PREFIX}ignoring new_tab_hint.de, expected text`,
            `${PREFIX}ignoring new_tab_hint.es, expected text`,
            `${PREFIX}ignoring new_tab_hint.fr, expected text`,
        ])
    })

    it('is off when no map entry is usable', () => {
        expect(hint({ de: 3 })).toBeNull()
        expect(warnings()).toEqual([`${PREFIX}ignoring new_tab_hint.de, expected text`])
    })

    it('warns about any other value and stays off', () => {
        for (const value of [true, 42, '', ['(opens in new tab)']]) expect(hint(value)).toBeNull()
        expect(warnings()).toEqual([
            `${PREFIX}invalid new_tab_hint true, ignoring it`,
            `${PREFIX}invalid new_tab_hint 42, ignoring it`,
            `${PREFIX}invalid new_tab_hint "", ignoring it`,
            `${PREFIX}invalid new_tab_hint ["(opens in new tab)"], ignoring it`,
        ])
    })
})

describe('loadConfig', () => {
    it('yields the defaults when the site has no config file', () => {
        expect(loadConfig({ cwd: tempDir('nera-link-attributes-'), warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('reads config/link-attributes.yaml from the site root', () => {
        const cwd = tempDir('nera-link-attributes-')
        writeFiles(cwd, { 'config/link-attributes.yaml': 'attributes:\n  - rel="nofollow"\n' })
        expect(loadConfig({ cwd, warn })).toEqual({ ...defaults(), attributes: ['rel="nofollow"'] })
    })

    it('honours app.folders.config', () => {
        const cwd = tempDir('nera-link-attributes-')
        writeFiles(cwd, { 'settings/link-attributes.yaml': 'attributes:\n  - rel="nofollow"\n' })
        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn }).attributes).toEqual(['rel="nofollow"'])
    })
})
