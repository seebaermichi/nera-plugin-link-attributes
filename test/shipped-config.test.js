import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadYaml } from '@nera-static/test-utils'
import { normalizeConfig } from '../src/config.js'

// `nera add link-attributes` copies this file into a site that has none. It
// is the starting point the plugin exists for (external links open in a new
// tab, safely, and say so), so unlike the default config it sets both keys.
const shipped = path.join(import.meta.dirname, '../config/link-attributes.yaml')

describe('config/link-attributes.yaml', () => {
    it('opens external links in a new tab, with rel="noopener noreferrer" and a hint in English and German', () => {
        expect(loadYaml(shipped)).toEqual({
            attributes: ['target="_blank"', 'rel="noopener noreferrer"'],
            new_tab_hint: { en: '(opens in new tab)', de: '(öffnet in neuem Tab)' },
        })
    })

    it('reads without a warning and loses nothing', () => {
        const warnings = []
        const config = normalizeConfig(loadYaml(shipped), { warn: (msg) => warnings.push(msg) })
        expect(config).toEqual(loadYaml(shipped))
        expect(warnings).toEqual([])
    })
})

describe('package.json files', () => {
    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point and src/', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf-8'))
        expect(pkg.files).toEqual(expect.arrayContaining(['config', 'index.js', 'src']))
    })
})
