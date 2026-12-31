// Everything about saving your progress in the browser (localStorage).
const KEY = 'datapath-progress-v1'

export const DEFAULT_STATS = {
  codeRuns: 0,
  queriesRun: 0,
  bugsFixed: 0,
  mistakesFixed: 0,
  perfectLessons: 0,
  bossesBeaten: 0,
}

export const DEFAULTS = {
  xp: 0,
  xpByDay: {}, // { "2026-12-15": 40 }
  lessonsByDay: {}, // { "2026-12-15": 2 }
  completed: {}, // { "py-variables": { at, times }, "boss:python-1": {...} }
  mistakes: [], // [{ key: "py-variables#3", level: 0, due: 1700000000000 }]
  exams: {}, // { "ml-exam-1": { best: { points, grade, passed }, last: {…}, times, at } }
  badges: {}, // { "first-code": 1700000000000 }
  stats: DEFAULT_STATS,
  dailyGoal: 20,
  sound: true,
  lang: 'en', // 'en' | 'hi' (Hinglish)
  track: 'python',
}

export function migrate(saved) {
  const p = { ...DEFAULTS, ...(saved || {}) }
  p.exams = p.exams || {}
  p.stats = { ...DEFAULT_STATS, ...(p.stats || {}) }
  // Phase 1 stored mistakes as plain strings.
  p.mistakes = (p.mistakes || []).map((m) => (typeof m === 'string' ? { key: m, level: 0, due: 0 } : m))
  return p
}

export function loadProgress() {
  try {
    return migrate(JSON.parse(localStorage.getItem(KEY)))
  } catch {
    return migrate(null)
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
  } catch {
    /* storage full or blocked: ignore */
  }
}

// Backup file: a small JSON file you can download and load on another device.
const BACKUP_APP = 'data-path'

export function makeBackup(progress) {
  return JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: new Date().toISOString(), progress }, null, 1)
}

export function backupFileName(d = new Date()) {
  return `data-path-backup-${todayKey(d)}.json`
}

// Returns the progress inside a backup file, or throws an Error with a simple message.
export function readBackup(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("This file isn't a Data Path backup (it can't be read).")
  }
  if (!data || data.app !== BACKUP_APP || typeof data.progress !== 'object' || data.progress === null) {
    throw new Error("This file isn't a Data Path backup.")
  }
  const p = data.progress
  if (typeof p.xp !== 'number' || typeof p.completed !== 'object' || p.completed === null) {
    throw new Error('This backup looks damaged (no XP or lessons inside).')
  }
  return { progress: migrate(p), exportedAt: data.exportedAt }
}

export function todayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const DAY = 24 * 60 * 60 * 1000
// Spaced repetition: fix it once → back in 1 day; fix again → back in 3 days; fix a third time → gone.
export const MISTAKE_GAPS = [1 * DAY, 3 * DAY]

// XP rules: 10 for a clean answer, 5 with hints / on a retry / with slips, 2 if the answer was shown.
export function xpFor(item, r, hints) {
  if (!r.correct) return 0
  if (hints >= 3) return 2
  if (item.retry || hints > 0 || !r.perfect) return 5
  return 10
}

export function isMistake(r, hints) {
  return !r.correct || !r.perfect || hints >= 3
}
