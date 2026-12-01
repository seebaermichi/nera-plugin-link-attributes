import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { attr, buildSite, makeSite, readPublic, tags } from '@nera-static/test-utils'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin and `run()` builds it.

const ENTRY = path.resolve(import.meta.dirname, '../index.js')
const SHIPPED = fs.readFileSync(path.resolve(import.meta.dirname, '../config/link-attributes.yaml'), 'utf-8')

const PAGE = [
    '---',
    'layout: layout.pug',
    '---',
    '# Links',
    '',
    '[Nera](https://nera.js.org), [internal](/about.html) and',
    '<a href="https://example.org" target="_self">an own target</a>.',
    '',
].join('\n')

const makeLinksSite = (files = {}) => makeSite({
    plugins: { 'link-attributes': ENTRY },
    files: { 'pages/index.md': PAGE, ...files },
})

// Each `<a>` of a built page as `{ href, target, rel }`.
const links = (html) => tags(html, 'a').map((attrs) => ({
    href: attr(attrs, 'href'),
    target: attr(attrs, 'target'),
    rel: attr(attrs, 'rel'),
}))

describe('a site with the shipped config/link-attributes.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeLinksSite({ 'config/link-attributes.yaml': SHIPPED })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('opens external links in a new tab and leaves internal links and existing attributes alone', () => {
        expect(links(readPublic(root, 'index.html'))).toEqual([
            { href: 'https://nera.js.org', target: '_blank', rel: 'noopener noreferrer' },
            { href: '/about.html', target: undefined, rel: undefined },
            { href: 'https://example.org', target: '_self', rel: 'noopener noreferrer' },
        ])
    })
})

describe('a site without config/link-attributes.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeLinksSite()
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings and changes no link', () => {
        expect(warnings).toEqual([])
        expect(links(readPublic(root, 'index.html'))).toEqual([
            { href: 'https://nera.js.org', target: undefined, rel: undefined },
            { href: '/about.html', target: undefined, rel: undefined },
            { href: 'https://example.org', target: '_self', rel: undefined },
        ])
    })
})

describe('a site with a mistake in config/link-attributes.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeLinksSite({
            'config/link-attributes.yaml': 'attributes:\n  - rel="nofollow"\n  - 3\nattribute: x\n',
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('applies what is valid and warns about the rest', () => {
        expect(links(readPublic(root, 'index.html'))[0]).toEqual({
            href: 'https://nera.js.org', target: undefined, rel: 'nofollow',
        })
        expect(warnings).toEqual([
            '⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring attributes entries that are ' +
                'no attribute such as target="_blank": 3',
            '⚠️ plugin-link-attributes: config/link-attributes.yaml: ignoring unknown key "attribute"',
        ])
    })
})
