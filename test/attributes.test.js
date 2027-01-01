import { describe, expect, it } from 'vitest'
import { addAttributes, parseAttribute } from '../src/attributes.js'

const DEFAULT = [
    { name: 'target', value: '_blank' },
    { name: 'rel', value: 'noopener noreferrer' },
]

describe('parseAttribute', () => {
    it('splits an entry into name and value, without the quotes around the value', () => {
        expect(parseAttribute('target="_blank"')).toEqual({ name: 'target', value: '_blank' })
        expect(parseAttribute('rel="noopener noreferrer"')).toEqual({ name: 'rel', value: 'noopener noreferrer' })
        expect(parseAttribute('rel=nofollow')).toEqual({ name: 'rel', value: 'nofollow' })
        expect(parseAttribute('data-x=')).toEqual({ name: 'data-x', value: '' })
    })

    // Regression (2.1.1): `attr.split('=')` dropped everything after the
    // second `=`, so `data-track="src=nav&type=ext"` became `data-track="src"`.
    it('splits on the first "=" only, so a value may contain "="', () => {
        expect(parseAttribute('data-track="src=nav&type=ext"')).toEqual({ name: 'data-track', value: 'src=nav&type=ext' })
        expect(parseAttribute('aria-label="opens = external"')).toEqual({ name: 'aria-label', value: 'opens = external' })
    })

    it('drops one double quote at each end of the value and keeps those inside', () => {
        expect(parseAttribute('title="a"b"')).toEqual({ name: 'title', value: 'a"b' })
    })

    it('gives an entry without "=" the value true', () => {
        expect(parseAttribute('download')).toEqual({ name: 'download', value: true })
    })

    it('returns null for a name that cannot be an HTML attribute name', () => {
        for (const entry of ['', '=x', 'a b=1', 'a>b=1', 'a/b', '"target"=_blank', 'it\'s=1', ' target=_blank']) {
            expect(parseAttribute(entry)).toBeNull()
        }
    })
})

describe('addAttributes', () => {
    it('adds every attribute to links whose href starts with http or www', () => {
        expect(addAttributes('<p>Visit <a href="http://example.com">Example</a></p>', DEFAULT)).toBe(
            '<p>Visit <a href="http://example.com" target="_blank" rel="noopener noreferrer">Example</a></p>',
        )
        expect(addAttributes('<a href="https://example.com">Nera</a>', DEFAULT)).toBe(
            '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Nera</a>',
        )
        expect(addAttributes('<a href="www.example.com">WWW</a>', DEFAULT)).toBe(
            '<a href="www.example.com" target="_blank" rel="noopener noreferrer">WWW</a>',
        )
    })

    it('leaves internal links, anchors and other schemes alone', () => {
        const html = '<a href="/internal-page">Internal</a><a href="#top">Top</a>' +
            '<a href="mailto:a@example.com">Mail</a><a>None</a>'

        expect(addAttributes(html, DEFAULT)).toBe(html)
    })

    it('keeps an attribute the link already carries', () => {
        expect(addAttributes('<a href="http://example.com" target="_self">Custom</a>', DEFAULT)).toBe(
            '<a href="http://example.com" target="_self" rel="noopener noreferrer">Custom</a>',
        )
        expect(addAttributes('<a href="https://example.org" target="_blank" rel="me">Blank</a>', DEFAULT)).toBe(
            '<a href="https://example.org" target="_blank" rel="me">Blank</a>',
        )
    })

    it('fills an attribute that is present but empty', () => {
        expect(addAttributes('<a href="https://example.com" target="">Ext</a>', DEFAULT)).toBe(
            '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Ext</a>',
        )
    })

    it('writes a value containing "=" in full and escapes "&"', () => {
        expect(addAttributes('<a href="https://example.com">Ext</a>', [{ name: 'data-track', value: 'src=nav&type=ext' }])).toBe(
            '<a href="https://example.com" data-track="src=nav&amp;type=ext">Ext</a>',
        )
    })

    it('writes an attribute without a value as "true"', () => {
        expect(addAttributes('<a href="https://example.com">Ext</a>', [{ name: 'download', value: true }])).toBe(
            '<a href="https://example.com" download="true">Ext</a>',
        )
    })

    it('wraps no html, head or body around a fragment', () => {
        expect(addAttributes('<h1>Title</h1>\n<p>Text</p>', DEFAULT)).toBe('<h1>Title</h1>\n<p>Text</p>')
        expect(addAttributes('', DEFAULT)).toBe('')
    })
})

describe('addAttributes with a hint', () => {
    const HINT = '(opens in new tab)'
    // The markup is public contract, so it is written out here.
    const span = (text = HINT) => '<span class="nera-new-tab-hint" data-search-ignore="" ' +
        'style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap">' +
        ` ${text}</span>`

    it('ends each external link that gets target="_blank" with the hidden hint', () => {
        expect(addAttributes('<a href="https://example.com">Ext</a> <a href="www.example.com">WWW</a>', DEFAULT, HINT)).toBe(
            `<a href="https://example.com" target="_blank" rel="noopener noreferrer">Ext${span()}</a> ` +
                `<a href="www.example.com" target="_blank" rel="noopener noreferrer">WWW${span()}</a>`,
        )
    })

    it('covers a target="_blank" the author wrote, in any case and without attributes', () => {
        expect(addAttributes('<a href="https://example.com" target="_BLANK">Ext</a>', [], HINT)).toBe(
            `<a href="https://example.com" target="_BLANK">Ext${span()}</a>`,
        )
    })

    it('gives no hint to a link that does not open in a new tab', () => {
        const self = '<a href="https://example.com" target="_self" rel="me">Ext</a>'
        const plain = '<a href="https://example.com">Ext</a>'

        expect(addAttributes(self, DEFAULT, HINT)).toBe(self)
        expect(addAttributes(plain, [], HINT)).toBe(plain)
    })

    it('leaves internal links alone, also with target="_blank"', () => {
        const html = '<a href="/about.html">About</a><a href="/file.pdf" target="_blank">PDF</a>'

        expect(addAttributes(html, DEFAULT, HINT)).toBe(html)
    })

    it('adds the hint after an image that is the whole link', () => {
        expect(addAttributes('<a href="https://example.com" target="_blank"><img src="/a.png" alt="Logo"></a>', [], HINT)).toBe(
            `<a href="https://example.com" target="_blank"><img src="/a.png" alt="Logo">${span()}</a>`,
        )
    })

    it('adds the hint once, on a second run and beside a notice written by hand', () => {
        const once = addAttributes('<a href="https://example.com">Ext</a>', DEFAULT, HINT)
        const byHand = '<a href="https://example.com" target="_blank">Ext (opens in\nnew tab)</a>'

        expect(addAttributes(once, DEFAULT, HINT)).toBe(once)
        expect(addAttributes(byHand, [], HINT)).toBe(byHand)
    })

    it('inserts the hint as text, never as HTML', () => {
        expect(addAttributes('<a href="https://example.com" target="_blank">Ext</a>', [], '<b>new</b> & tab')).toBe(
            `<a href="https://example.com" target="_blank">Ext${span('&lt;b&gt;new&lt;/b&gt; &amp; tab')}</a>`,
        )
    })
})

describe('which links and attributes addAttributes reads', () => {
    const TARGET = [{ name: 'target', value: '_blank' }]

    it('keeps a boolean attribute the author set, whatever its value', () => {
        expect(addAttributes('<a href="https://a" hidden>x</a>', [{ name: 'hidden', value: 'x' }]))
            .toBe('<a href="https://a" hidden="">x</a>')
    })

    it('fills any other empty attribute', () => {
        expect(addAttributes('<a href="https://a" target="" rel="">x</a>', DEFAULT))
            .toBe('<a href="https://a" target="_blank" rel="noopener noreferrer">x</a>')
    })

    it.each([
        ['href="https://a" xlink:href="/b"', ' target="_blank"'],
        ['xlink:href="/b" href="https://a"', ' target="_blank"'],
        ['href="/b" xlink:href="https://a"', ''],
        ['xlink:href="https://a" href="/b"', ''],
        ['xlink:href="https://a"', ' target="_blank"'],
    ])('keeps both hrefs of an SVG link and goes by href: %s', (attrs, added) => {
        expect(addAttributes(`<svg><a ${attrs}>x</a></svg>`, TARGET)).toBe(`<svg><a ${attrs}${added}>x</a></svg>`)
    })

    it.each(['HTTPS://a', ' https://a'])('does not treat %j as external', (href) => {
        const html = `<a href="${href}">x</a>`
        expect(addAttributes(html, TARGET)).toBe(html)
    })

    it('processes a link inside <template>, not inside <noscript> or <textarea>', () => {
        const link = '<a href="https://a">x</a>'
        expect(addAttributes(`<template>${link}</template>`, TARGET))
            .toBe('<template><a href="https://a" target="_blank">x</a></template>')
        for (const tag of ['noscript', 'textarea']) {
            expect(addAttributes(`<${tag}>${link}</${tag}>`, TARGET)).not.toContain('target')
        }
    })

    it('finds the hint in a nested element, but not in a comment', () => {
        const nested = '<a href="https://a" target="_blank">x <b>(new tab)</b></a>'
        expect(addAttributes(nested, TARGET, '(new tab)')).toBe(nested)
        expect(addAttributes('<a href="https://a">x<!-- (new tab) --></a>', TARGET, '(new tab)'))
            .toContain('<span class="nera-new-tab-hint"')
    })
})
