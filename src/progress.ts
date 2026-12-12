import {storage, type StorageValue} from 'rapp'
import {LEVELS, type JlptLevel} from './words'

export const DAILY_TARGET = 10

const KEY = 'study'

export interface StudyProgress {
  learnt: string[]
  day: string
  learnedToday: number
  notLearntToday: number
  level: JlptLevel
}

export function wordId(level: string, index: number): string {
  return `${level}:${index}`
}

export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function emptyProgress(): StudyProgress {
  return {learnt: [], day: todayKey(), learnedToday: 0, notLearntToday: 0, level: 'N5'}
}

function readLevel(value: StorageValue | undefined): JlptLevel {
  return LEVELS.find(level => level === value) ?? 'N5'
}

export async function loadProgress(): Promise<StudyProgress> {
  const today = todayKey()
  try {
    const saved = await storage.get(KEY)
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return emptyProgress()
    const learntRaw = saved.learnt
    const learnt = Array.isArray(learntRaw)
      ? learntRaw.filter((item): item is string => typeof item === 'string' && /^N[1-5]:\d+$/.test(item))
      : []
    const sameDay = saved.day === today
    const learnedToday = sameDay && typeof saved.learnedToday === 'number' ? saved.learnedToday : 0
    const notLearntToday = sameDay && typeof saved.notLearntToday === 'number' ? saved.notLearntToday : 0
    return {learnt, day: today, learnedToday, notLearntToday, level: readLevel(saved.level)}
  } catch {
    return emptyProgress()
  }
}

export async function saveProgress(progress: StudyProgress): Promise<void> {
  const value: StorageValue = {
    learnt: progress.learnt,
    day: progress.day,
    learnedToday: progress.learnedToday,
    notLearntToday: progress.notLearntToday,
    level: progress.level,
  }
  await storage.set(KEY, value)
}
