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
