import {files} from 'rapp'

// Vocabulary from https://github.com/elzup/jlpt-word-list (MIT).
// Meanings are Traditional Chinese glosses of that list. Notice: res/jlpt/LICENSE.txt.
// `index` is the word's place in that packaged list. Learnt ids use it, so the file order is the identity.

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

export const LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']

export interface JapaneseWord {
  word: string
  reading: string
  meaning: string
  level: JlptLevel
  index: number
}

export const DECKS: Record<JlptLevel, JapaneseWord[]> = {
  N5: [],
  N4: [],
  N3: [],
  N2: [],
  N1: [],
}

const PART_NAME = /^n[1-5]-\d+\.json$/

function readManifest(value: unknown): Record<JlptLevel, string[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('manifest')
  const record = value as Record<string, unknown>
  const manifest = {} as Record<JlptLevel, string[]>
  for (const level of LEVELS) {
    const parts = record[level]
    if (!Array.isArray(parts) || parts.some(part => typeof part !== 'string' || !PART_NAME.test(part))) {
      throw new Error(level)
    }
    manifest[level] = parts
  }
  return manifest
}

function readRows(value: unknown): [string, string, string][] {
  if (!Array.isArray(value)) throw new Error('deck')
  const rows: [string, string, string][] = []
  for (const row of value) {
    if (!Array.isArray(row) || row.length < 3) throw new Error('row')
    const word = row[0]
    const reading = row[1]
    const meaning = row[2]
    if (typeof word !== 'string' || typeof reading !== 'string' || typeof meaning !== 'string') {
      throw new Error('cell')
    }
    if (!word || !reading) throw new Error('empty')
    rows.push([word, reading, meaning])
  }
  return rows
}

export async function loadDecks(): Promise<void> {
  const manifest = readManifest(JSON.parse(await files.readResource('@jlpt/levels.json')))
  for (const level of LEVELS) {
    const rows: [string, string, string][] = []
    for (const name of manifest[level]) {
      rows.push(...readRows(JSON.parse(await files.readResource(`@jlpt/${name}`))))
    }
    if (rows.length === 0) throw new Error(level)
    DECKS[level] = rows.map(([word, reading, meaning], index) => ({word, reading, meaning, level, index}))
  }
}
