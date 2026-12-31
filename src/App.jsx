import { useEffect, useRef, useState } from 'react'
import { DEFAULTS, MISTAKE_GAPS, isMistake, loadProgress, migrate, saveProgress, todayKey, xpFor } from './lib/progress.js'
import { levelInfo } from './lib/levels.js'
import { exams, lessonsById, tracks, units } from './lib/content.js'
import { BADGES } from './lib/badges.js'
import { celebrate, playSound } from './lib/fx.js'
import { AppCtx } from './context.jsx'
import { useKeyboardInset } from './lib/keyboard.js'
import { Bar, Btn } from './components/ui.jsx'
import Lesson from './components/Lesson.jsx'
import Session from './components/Session.jsx'
import Exam from './components/Exam.jsx'
import { HomeTab, PracticeTab, SettingsTab, StatsTab } from './components/tabs.jsx'

const TABS = [
  { id: 'home', label: 'Learn', icon: '🏠' },
  { id: 'practice', label: 'Practice', icon: '🔁' },
  { id: 'stats', label: 'Stats', icon: '📊' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
]

export default function App() {
  const [progress, setProgress] = useState(loadProgress)
  const [tab, setTab] = useState('home')
  const [lessonId, setLessonId] = useState(null)
  const [session, setSession] = useState(null)
  const [examId, setExamId] = useState(null)
  const [popup, setPopup] = useState(null) // { kind: 'level' | 'badge', ... }

  // Keep the editor and buttons above the phone keyboard.
  useKeyboardInset()

  // Save to the browser every time progress changes.
  useEffect(() => saveProgress(progress), [progress])

  // Level-up celebration.
  const lvl = levelInfo(progress.xp)
  const prevLevel = useRef(lvl.index)
  useEffect(() => {
    if (lvl.index > prevLevel.current) {
      setPopup({ kind: 'level', emoji: lvl.emoji, name: lvl.name })
      celebrate()
      playSound('win', progress.sound)
    }
    prevLevel.current = lvl.index
  }, [lvl.index])

  // New badges.
  useEffect(() => {
    const fresh = BADGES.filter((b) => !progress.badges[b.id] && b.test(progress))
    if (fresh.length === 0) return
    const now = Date.now()
    setProgress((s) => ({ ...s, badges: { ...s.badges, ...Object.fromEntries(fresh.map((b) => [b.id, now])) } }))
    setPopup((p) => p || { kind: 'badge', emoji: fresh[0].emoji, name: fresh[0].name, desc: fresh[0].desc, more: fresh.length - 1 })
    celebrate()
  }, [progress])

  const update = (fn) => setProgress((s) => fn(s))
  const bumpIn = (s, key, n = 1) => ({ ...s, stats: { ...s.stats, [key]: (s.stats[key] || 0) + n } })

  const api = {
    award(n) {
      if (!n) return
      update((s) => {
        const d = todayKey()
        return { ...s, xp: s.xp + n, xpByDay: { ...s.xpByDay, [d]: (s.xpByDay[d] || 0) + n } }
      })
    },
    bump(key, n = 1) {
      update((s) => bumpIn(s, key, n))
    },
    addMistake(key) {
      update((s) => ({ ...s, mistakes: [...s.mistakes.filter((m) => m.key !== key), { key, level: 0, due: Date.now() }] }))
    },
    fixMistake(key) {
      update((s) => {
        const m = s.mistakes.find((x) => x.key === key)
        let mistakes = s.mistakes.filter((x) => x.key !== key)
        if (m && m.level < MISTAKE_GAPS.length) mistakes = [...mistakes, { key, level: m.level + 1, due: Date.now() + MISTAKE_GAPS[m.level] }]
        return bumpIn({ ...s, mistakes }, 'mistakesFixed')
      })
    },
    // Called after every answer. Returns the XP earned.
    answer(item, r, hints, mode) {
      const ex = item.ex
      const mistake = isMistake(r, hints)
      let gain = xpFor(item, r, hints)
      if (mode === 'mistakes' && !mistake) gain = item.retry ? 5 : 15
      api.award(gain)
      if (mistake && mode !== 'test') api.addMistake(item.key)
      else if (!mistake && mode === 'mistakes') api.fixMistake(item.key)
      if ((ex.type === 'bug' || ex.bug) && !mistake) api.bump('bugsFixed')
      if (ex.type === 'code') api.bump('codeRuns')
      if (ex.type === 'sql') api.bump('queriesRun')
      return gain
    },
    lessonDone(id, perfect) {
      update((s) => {
        const d = todayKey()
        let n = {
          ...s,
          completed: { ...s.completed, [id]: { at: Date.now(), times: (s.completed[id]?.times || 0) + 1 } },
          lessonsByDay: { ...s.lessonsByDay, [d]: (s.lessonsByDay[d] || 0) + 1 },
        }
        if (perfect) n = bumpIn(n, 'perfectLessons')
        return n
      })
    },
    bossDone(unitId) {
      update((s) => bumpIn({ ...s, completed: { ...s.completed, ['boss:' + unitId]: { at: Date.now() } } }, 'bossesBeaten'))
    },
    examDone(id, result) {
      api.award(Math.round(result.points))
      update((s) => {
        const old = s.exams[id]
        const best = old && old.best.points >= result.points ? old.best : result
        return { ...s, exams: { ...s.exams, [id]: { best, last: result, times: (old?.times || 0) + 1, at: Date.now() } } }
      })
    },
    // Passing a test-out marks every lesson up to and including that unit as done.
    testOut(trackId, unitId) {
      const tr = tracks.find((x) => x.id === trackId)
      const idx = tr.units.findIndex((u) => u.id === unitId)
      const ids = tr.units.slice(0, idx + 1).flatMap((u) => u.lessons.filter((l) => l.practice).map((l) => l.id))
      update((s) => {
        const completed = { ...s.completed }
        for (const id of ids) if (!completed[id]) completed[id] = { at: Date.now(), times: 0, testedOut: true }
        return { ...s, completed }
      })
    },
    set(patch) {
      update((s) => ({ ...s, ...patch }))
    },
    reset() {
      prevLevel.current = 0
      exams.forEach((e) => localStorage.removeItem(`datapath-exam-${e.id}`))
      setProgress(migrate({ ...DEFAULTS }))
    },
    // Load progress from a backup file (no level-up party for restored XP).
    restore(p) {
      prevLevel.current = levelInfo(p.xp).index
      setProgress(migrate(p))
    },
  }

  const ctx = { api, lang: progress.lang, sound: progress.sound }

  const popupEl = popup && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center animate-pop">
        <div className="text-7xl">{popup.emoji}</div>
        <div className="mt-3 text-xs font-extrabold uppercase tracking-wider text-amber-500">{popup.kind === 'level' ? 'Level up!' : 'New badge!'}</div>
        <div className="text-3xl font-black text-slate-800">{popup.name}</div>
        <p className="mt-2 text-slate-500">
          {popup.kind === 'level' ? 'Look at you go! Keep learning to reach the next level.' : popup.desc}
          {popup.more > 0 && ` (+${popup.more} more, see Stats)`}
        </p>
        <Btn className="mt-6 w-full" onClick={() => setPopup(null)}>
          Yay!
        </Btn>
      </div>
    </div>
  )

  let screen
  if (lessonId && lessonsById[lessonId]) {
    screen = <Lesson key={lessonId} lesson={lessonsById[lessonId]} onExit={() => setLessonId(null)} />
  } else if (examId && exams.some((e) => e.id === examId)) {
    screen = <Exam key={examId} exam={exams.find((e) => e.id === examId)} onExit={() => setExamId(null)} />
  } else if (session) {
    screen = <Session session={session} onExit={() => setSession(null)} />
  } else {
    const todayXp = progress.xpByDay[todayKey()] || 0
    screen = (
      <div className="min-h-screen pb-28">
        <header className="sticky top-0 z-20 border-b-2 border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
            <div className="text-xl font-black text-brand">🌱 Data Path</div>
            <div className="ml-auto flex items-center gap-3 text-sm font-extrabold">
              <span className="text-slate-500" title="Your level">
                {lvl.emoji} {lvl.name}
              </span>
              <span className="text-amber-500" title="Total XP">
                ⚡ {progress.xp}
              </span>
            </div>
          </div>
          <div className="mx-auto flex max-w-xl items-center gap-3 px-4 pb-3">
            <span className="whitespace-nowrap text-xs font-bold text-slate-500">🎯 Today</span>
            <Bar pct={todayXp / progress.dailyGoal} className="h-3" color={todayXp >= progress.dailyGoal ? 'bg-brand' : 'bg-amber-400'} />
            <span className="whitespace-nowrap text-xs font-bold text-slate-500">
              {todayXp}/{progress.dailyGoal} XP{todayXp >= progress.dailyGoal ? ' ✅' : ''}
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-4 py-6">
          {tab === 'home' && <HomeTab progress={progress} onStartLesson={setLessonId} onStartSession={setSession} onStartExam={setExamId} />}
          {tab === 'practice' && <PracticeTab progress={progress} onStart={setSession} onStartExam={setExamId} />}
          {tab === 'stats' && <StatsTab progress={progress} />}
          {tab === 'settings' && <SettingsTab progress={progress} />}
        </main>

        <nav className="kb-hide fixed inset-x-0 bottom-0 z-30 border-t-2 border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto grid max-w-xl grid-cols-4">
            {TABS.map((tb) => (
              <button
                key={tb.id}
                onClick={() => setTab(tb.id)}
                className={`m-1.5 flex flex-col items-center rounded-2xl border-2 py-1.5 text-xs font-extrabold uppercase tracking-wide ${
                  tab === tb.id ? 'border-sky-300 bg-sky-50 text-sky-600' : 'border-transparent text-slate-400 hover:bg-slate-50'
                }`}
              >
                <span className="text-2xl">{tb.icon}</span>
                {tb.label}
              </button>
            ))}
          </div>
        </nav>
      </div>
    )
  }

  return (
    <AppCtx.Provider value={ctx}>
      {screen}
      {popupEl}
    </AppCtx.Provider>
  )
}
