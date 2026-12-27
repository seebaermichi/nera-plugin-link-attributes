import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'

const EXTERNAL = '<p><a href="https://example.com">Ext</a></p>'
const SHIPPED = 'attributes:\n  - target="_blank"\n  - rel="noopener noreferrer"\n'

const pageData = (content, meta = {}) => ({ content, meta })
const site = (yaml) => useSiteCwd({ 'config/link-attributes.yaml': yaml })

let warnings

// Every test starts in an empty site: the config shipped in this repo is a
// file no site has unless it copied it.
beforeEach(() => {
    warnings = captureConsole('warn')
    useSiteCwd()
})

describe('plugin hooks', () => {
    it('exports the hook and nothing else', () => {
        expect(Object.keys(plugin)).toEqual(['getMetaData'])
    })

    it('exports a synchronous hook, as core expects', () => {
        expect(plugin.getMetaData.constructor.name).toBe('Function')
    })

    it('returns an array when called without arguments', () => {
        expect(plugin.getMetaData()).toEqual([])
    })
})

describe('getMetaData', () => {
    it('adds the configured attributes to external links only', () => {
        site(SHIPPED)

        const result = plugin.getMetaData({
            pagesData: [
                pageData('<p>Visit <a href="http://example.com">Example</a></p>', { title: 'Example' }),
                pageData('<a href="www.example.com">WWW</a>'),
                pageData('<a href="/internal-page">Internal</a>', { title: 'Internal' }),
            ],
        })

        expect(result).toEqual([
            pageData('<p>Visit <a href="http://example.com" target="_blank" rel="noopener noreferrer">Example</a></p>', { title: 'Example' }),
            pageData('<a href="www.example.com" target="_blank" rel="noopener noreferrer">WWW</a>'),
            pageData('<a href="/internal-page">Internal</a>', { title: 'Internal' }),
        ])
        expect(warnings()).toEqual([])
    })

    it('does not overwrite an attribute a link already has', () => {
        site(SHIPPED)

        const [{ content }] = plugin.getMetaData({
            pagesData: [pageData('<a href="http://example.com" target="_self">Custom Target</a>')],
        })

        expect(content).toBe('<a href="http://example.com" target="_self" rel="noopener noreferrer">Custom Target</a>')
    })

    it('keeps the page objects it does not change and their other keys', () => {
        site(SHIPPED)
        const meta = { title: 'Ext' }
        const pagesData = [{ content: EXTERNAL, meta, extra: 1 }]

        const result = plugin.getMetaData({ pagesData })

        expect(result[0].meta).toBe(meta)
        expect(result[0].extra).toBe(1)
        expect(pagesData[0].content).toBe(EXTERNAL)
    })

    // Regression (2.1.0): without the file the hook crashed on the first page
    // with an external link.
    it('returns the pages untouched without config/link-attributes.yaml', () => {
        const pagesData = [pageData(EXTERNAL, { title: 'Ext' })]

        expect(plugin.getMetaData({ pagesData })).toBe(pagesData)
        expect(warnings()).toEqual([])
    })

    it('returns the pages untouched when attributes is empty', () => {
        site('attributes: []\n')
        const pagesData = [pageData(EXTERNAL)]

        expect(plugin.getMetaData({ pagesData })).toBe(pagesData)
        expect(warnings()).toEqual([])
    })

    it('returns the pages untouched and warns when the config has an unknown key only', () => {
        site('something_else: true\n')
        const pagesData = [pageData(EXTERNAL)]

        expect(plugin.getMetaData({ pagesData })).toBe(pagesData)
        expect(warnings()).toEqual([
            '⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring unknown key "something_else"',
        ])
    })

    it('warns about an invalid entry and still applies the valid ones', () => {
        site('attributes:\n  - 3\n  - rel="nofollow"\n')

        const [{ content }] = plugin.getMetaData({ pagesData: [pageData(EXTERNAL)] })

        expect(content).toBe('<p><a href="https://example.com" rel="nofollow">Ext</a></p>')
        expect(warnings()).toEqual([
            '⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring attributes entries that are ' +
                'no attribute such as target="_blank": 3',
        ])
    })

    it('preserves attribute values that contain "="', () => {
        site('attributes:\n  - data-track="src=nav&type=ext"\n  - aria-label="opens = external"\n')

        const [{ content }] = plugin.getMetaData({ pagesData: [pageData('<a href="https://example.com">Ext</a>')] })

        // cheerio HTML-escapes the `&`.
        expect(content).toBe(
            '<a href="https://example.com" data-track="src=nav&amp;type=ext" aria-label="opens = external">Ext</a>',
        )
    })

    it('reads the config on every call, so an edit needs no restart', () => {
        site(SHIPPED)
        plugin.getMetaData({ pagesData: [pageData(EXTERNAL)] })
        site('attributes:\n  - rel="nofollow"\n')

        const [{ content }] = plugin.getMetaData({ pagesData: [pageData(EXTERNAL)] })

        expect(content).toBe('<p><a href="https://example.com" rel="nofollow">Ext</a></p>')
    })

    it('reads the config from app.folders.config', () => {
        useSiteCwd({ 'settings/link-attributes.yaml': 'attributes:\n  - rel="nofollow"\n' })

        const [{ content }] = plugin.getMetaData({
            app: { folders: { config: 'settings' } },
            pagesData: [pageData(EXTERNAL)],
        })

        expect(content).toBe('<p><a href="https://example.com" rel="nofollow">Ext</a></p>')
    })
})

describe('getMetaData with new_tab_hint', () => {
    const HINTS = 'new_tab_hint:\n  en: (opens in new tab)\n  de: (öffnet in neuem Tab)\n'
    const BLANK = '<a href="https://example.com" target="_blank">Ext</a>'
    const HINT_SPAN = /<span class="nera-new-tab-hint"[^>]*>([^<]*)<\/span><\/a>/

    // The text of the hint in each page, null for a page without one.
    const hints = (pages) => pages.map(({ content }) => HINT_SPAN.exec(content)?.[1] ?? null)

    it('takes the page language before the site language, and no other as a fallback', () => {
        site(SHIPPED + HINTS)

        const result = plugin.getMetaData({
            app: { lang: 'de' },
            pagesData: [pageData(EXTERNAL, { lang: 'en' }), pageData(EXTERNAL), pageData(EXTERNAL, { lang: 'es' })],
        })

        expect(hints(result)).toEqual([' (opens in new tab)', ' (öffnet in neuem Tab)', null])
        expect(result[2].content).toBe(
            '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">Ext</a></p>',
        )
        expect(warnings()).toEqual([])
    })

    it('uses a single text for every language', () => {
        site(`${SHIPPED}new_tab_hint: ↗\n`)

        const result = plugin.getMetaData({ pagesData: [pageData(EXTERNAL, { lang: 'en' }), pageData(EXTERNAL, { lang: 'es' })] })

        expect(hints(result)).toEqual([' ↗', ' ↗'])
    })

    it('works without attributes and passes a page without a hint through untouched', () => {
        site(HINTS)
        const pagesData = [pageData(BLANK, { lang: 'en' }), pageData(BLANK, { lang: 'es' })]

        const result = plugin.getMetaData({ pagesData })

        expect(hints(result)).toEqual([' (opens in new tab)', null])
        expect(result[1]).toBe(pagesData[1])
    })

    it('warns about an invalid value and still applies the attributes', () => {
        site('attributes:\n  - target="_blank"\nnew_tab_hint: true\n')

        const [{ content }] = plugin.getMetaData({ pagesData: [pageData(EXTERNAL)] })

        expect(content).toBe('<p><a href="https://example.com" target="_blank">Ext</a></p>')
        expect(warnings()).toEqual([
            '⚠️ plugin-link-attributes: config/link-attributes.yaml: invalid new_tab_hint true, ignoring it',
        ])
    })
})
