import {resources, state} from 'rapp'
import {DAILY_TARGET, loadProgress, saveProgress, todayKey, wordId} from './progress'
import {DECKS, LEVELS, loadDecks, type JapaneseWord, type JlptLevel} from './words'

export const levelLabel = state<string>(LEVELS[0])
export const word = state('')
export const reading = state('')
export const meaning = state('')
export const progress = state('')
export const statsLine = state('')
export const todayLine = state('')
export const levelLine = state('')
export const allLine = state('')
export const poseLine = state('')
export const done = state(false)
export const loadError = state(false)

let learnt = new Set<string>()
let learnedToday = 0
let notLearntToday = 0
let day = todayKey()
let levelIndex = 0
let wordIndex = 0

export async function restore(): Promise<void> {
  try {
    await loadDecks()
  } catch {
    loadError.set(true)
    done.set(true)
    word.set('')
    reading.set('')
    meaning.set('')
    return
  }
  const saved = await loadProgress()
  learnt = new Set(saved.learnt)
  learnedToday = saved.learnedToday
  notLearntToday = saved.notLearntToday
  day = saved.day
  const index = LEVELS.indexOf(saved.level)
  levelIndex = index < 0 ? 0 : index
  wordIndex = 0
  show()
}

export function selectLevel(level: JlptLevel): void {
  if (loadError.get()) return
  const index = LEVELS.indexOf(level)
  if (index < 0) return
  levelIndex = index
  wordIndex = 0
  show()
  persist()
}

export function nextWord(): void {
  if (loadError.get()) return
  const deck = remaining()
  if (deck.length === 0) {
    show()
    return
  }
  wordIndex = (wordIndex + 1) % deck.length
  show()
}

export function markNotLearnt(): void {
  if (loadError.get()) return
  if (remaining().length === 0) {
    show()
    return
  }
  rollDay()
  notLearntToday += 1
  nextWord()
  persist()
}

export function markLearnt(): void {
  if (loadError.get()) return
  const deck = remaining()
  const item = deck[wordIndex]
  if (!item) {
    show()
    return
  }
  rollDay()
  const id = wordId(item.level, item.index)
  if (!learnt.has(id)) {
    learnt.add(id)
    learnedToday += 1
  }
  if (wordIndex >= deck.length - 1) wordIndex = 0
  show()
  persist()
}

function show(): void {
  const level = currentLevel()
  levelLabel.set(level)
  const deck = remaining()
  publishStats(level, deck.length)
  if (deck.length === 0) {
    done.set(true)
    word.set('')
    reading.set('')
    meaning.set('')
    return
  }
  done.set(false)
  if (wordIndex >= deck.length) wordIndex = 0
  const item = deck[wordIndex] as JapaneseWord
  word.set(item.word)
  reading.set(item.reading)
  meaning.set(item.meaning)
}

function remaining(): readonly JapaneseWord[] {
  const level = currentLevel()
  return DECKS[level].filter(item => !learnt.has(wordId(item.level, item.index)))
}

function currentLevel(): JlptLevel {
  return LEVELS[levelIndex] ?? 'N5'
}

function publishStats(level: JlptLevel, leftCount: number): void {
  const today = resources.getString('@strings/today')
  const leftLabel = resources.getString('@strings/left')
  const totalLeft = countLeft()
  progress.set(`${level}   ${today} ${learnedToday}/${DAILY_TARGET}   ${leftLabel} ${leftCount}`)
  statsLine.set(`${today} ${learnedToday}/${DAILY_TARGET}   ${leftLabel} ${totalLeft}`)
  todayLine.set(`${today} ${learnedToday}/${DAILY_TARGET}`)
  levelLine.set(`${resources.getString('@strings/this_level')} ${leftLabel} ${leftCount}`)
  allLine.set(`${resources.getString('@strings/all_levels')} ${leftLabel} ${totalLeft}`)
}

export async function refreshFromStorage(): Promise<void> {
  if (loadError.get()) return
  const saved = await loadProgress()
  if (saved.learnt.length < learnt.size) return
  if (saved.day === day && saved.learnedToday < learnedToday) return
  const changed = saved.learnt.length !== learnt.size
    || saved.learnedToday !== learnedToday
    || saved.notLearntToday !== notLearntToday
  if (!changed) return
  learnt = new Set(saved.learnt)
  learnedToday = saved.learnedToday
  notLearntToday = saved.notLearntToday
  day = saved.day
  show()
}

function countLearnt(): number {
  let total = 0
  for (const level of LEVELS) {
    for (const item of DECKS[level]) {
      if (learnt.has(wordId(level, item.index))) total += 1
    }
  }
  return total
}

function countWords(): number {
  let total = 0
  for (const level of LEVELS) total += DECKS[level].length
  return total
}

function countLeft(): number {
  return countWords() - countLearnt()
}

function rollDay(): void {
  const today = todayKey()
  if (day === today) return
  day = today
  learnedToday = 0
  notLearntToday = 0
}

let persistChain: Promise<void> = Promise.resolve()

function persist(): void {
  // Queue writes so an older tilt cannot overwrite a newer learnt count.
  persistChain = persistChain.then(async () => {
    try {
      await saveProgress({
        learnt: [...learnt],
        day,
        learnedToday,
        notLearntToday,
        level: currentLevel(),
      })
    } catch {
      // The in-memory set still hides learnt words until the app restarts.
    }
  })
}
