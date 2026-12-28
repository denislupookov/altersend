import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RELEASE_NOTES, type ReleaseNote } from './releaseNotes'

const localesRoot = fileURLToPath(new URL('../../../locales/src/locales/', import.meta.url))

function readCatalog(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(localesRoot, locale, 'common.json'), 'utf8'))
}

function resolve(catalog: Record<string, unknown>, key: string): unknown {
  return key
    .replace(/^common:/, '')
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined,
      catalog
    )
}

function textKeys({ highlights, feature }: ReleaseNote): string[] {
  const listed = highlights.flatMap((item) => [item.titleKey, item.descriptionKey])
  if (!feature) return listed
  return [...listed, feature.titleKey, feature.descriptionKey, feature.freeDescriptionKey]
}

describe('release notes', () => {
  it('has translated copy for every release in every locale', () => {
    const locales = readdirSync(localesRoot).filter((name) => /^[a-z]{2}-[A-Za-z0-9]+$/.test(name))
    const missing: string[] = []

    for (const locale of locales) {
      const catalog = readCatalog(locale)

      for (const key of RELEASE_NOTES.flatMap(textKeys)) {
        if (typeof resolve(catalog, key) !== 'string') missing.push(`${locale}: ${key}`)
      }
    }

    expect(missing).toEqual([])
  })

  it('has something to show for every version', () => {
    const empty = RELEASE_NOTES.filter((note) => textKeys(note).length === 0)
    expect(empty.map((note) => note.version)).toEqual([])
  })

  it('keeps one entry per version', () => {
    const versions = RELEASE_NOTES.map((note) => note.version)
    expect(versions).toEqual([...new Set(versions)])
  })
})
