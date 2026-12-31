// Loads all lesson JSON files from src/content.
// To add a unit later: drop a new JSON file in src/content/units and list its id in course.json.
import course from '../content/course.json'

const unitModules = import.meta.glob('../content/units/*.json', { eager: true, import: 'default' })

export function isPlayable(lesson) {
  return Array.isArray(lesson.practice) && lesson.practice.length > 0
}

// Give every card and exercise a code language (python / sql) from its track.
const withLang = (x, lang) => (x ? { ...x, lang: x.lang || lang } : x)

export const units = {}
for (const raw of Object.values(unitModules)) {
  const lang = raw.track === 'sql' ? 'sql' : 'python'
  units[raw.id] = {
    ...raw,
    lessons: raw.lessons.map((l) =>
      isPlayable(l)
        ? {
            ...l,
            unitId: raw.id,
            learn: l.learn.map((c) => withLang(c, lang)),
            practice: l.practice.map((e) => withLang(e, lang)),
            apply: withLang(l.apply, lang),
            bonus: (l.bonus || []).map((e) => withLang(e, lang)), // optional code tasks after the lesson
          }
        : { ...l, unitId: raw.id },
    ),
    boss: raw.boss ? { ...raw.boss, tasks: raw.boss.tasks.map((e) => withLang(e, lang)) } : null,
  }
}

export const tracks = course.tracks.map((t) => ({
  ...t,
  units: (t.units || []).map((id) => units[id]).filter(Boolean),
}))

export const lessonsById = {}
export const exercisesByKey = {}

for (const u of Object.values(units)) {
  for (const l of u.lessons) {
    lessonsById[l.id] = l
    if (!isPlayable(l)) continue
    l.practice.forEach((ex, i) => {
      exercisesByKey[`${l.id}#${i}`] = { ...ex, lessonId: l.id, lessonTitle: l.title }
    })
    if (l.apply) exercisesByKey[`${l.id}#apply`] = { ...l.apply, lessonId: l.id, lessonTitle: l.title }
    l.bonus.forEach((ex, i) => {
      exercisesByKey[`${l.id}#code${i}`] = { ...ex, lessonId: l.id, lessonTitle: l.title }
    })
  }
  if (u.boss)
    u.boss.tasks.forEach((ex, i) => {
      exercisesByKey[`boss:${u.id}#${i}`] = { ...ex, lessonId: `boss:${u.id}`, lessonTitle: u.boss.title }
    })
}

// Practice exams, one JSON file each.
const examModules = import.meta.glob('../content/exams/*.json', { eager: true, import: 'default' })
export const exams = Object.values(examModules)

export const trackLessons = (track) => track.units.flatMap((u) => u.lessons.filter(isPlayable))

export function isTrackUnlocked(track, completed) {
  return !track.requires || !!completed[track.requires]
}

// 'done' | 'available' | 'locked' | 'soon'
export function lessonStatus(track, lesson, completed) {
  if (!isPlayable(lesson)) return 'soon'
  if (completed[lesson.id]) return 'done'
  const all = trackLessons(track)
  const i = all.findIndex((l) => l.id === lesson.id)
  return all.slice(0, i).every((l) => completed[l.id]) ? 'available' : 'locked'
}

export function bossStatus(unit, completed) {
  if (completed['boss:' + unit.id]) return 'done'
  const ls = unit.lessons.filter(isPlayable)
  return ls.length && ls.every((l) => completed[l.id]) ? 'available' : 'locked'
}

export function unitDone(unit, completed) {
  return unit.lessons.filter(isPlayable).every((l) => completed[l.id])
}

export function trackDone(trackId, completed) {
  const tr = tracks.find((t) => t.id === trackId)
  const all = tr ? trackLessons(tr) : []
  return all.length > 0 && all.every((l) => completed[l.id])
}

export function itemFromKey(key) {
  const ex = exercisesByKey[key]
  if (!ex) return null
  return { key, ex, stage: /#(apply|code\d+)$/.test(key) ? 'apply' : key.startsWith('boss:') ? 'boss' : 'practice' }
}

// Exercises for a "test out" quiz: tap-style questions from every lesson of the unit.
export function testOutKeys(unit) {
  return unit.lessons
    .filter(isPlayable)
    .flatMap((l) => l.practice.map((ex, i) => ({ key: `${l.id}#${i}`, type: ex.type })))
    .filter((x) => x.type !== 'code' && x.type !== 'sql' && x.type !== 'explain')
    .map((x) => x.key)
}
