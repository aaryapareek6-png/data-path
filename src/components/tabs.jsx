// The 4 main screens: Home (path map), Practice, Stats, Settings.
import { useRef, useState } from 'react'
import { Bar, Btn } from './ui.jsx'
import {
  bossStatus,
  exams,
  exercisesByKey,
  isTrackUnlocked,
  itemFromKey,
  lessonStatus,
  testOutKeys,
  tracks,
  unitDone,
} from '../lib/content.js'
import { LEVELS, levelInfo } from '../lib/levels.js'
import { backupFileName, makeBackup, readBackup, todayKey } from '../lib/progress.js'
import { BADGES } from '../lib/badges.js'
import { shuffle } from '../lib/fx.js'
import { tx } from '../lib/i18n.js'
import { useApp } from '../context.jsx'

/* ---------------- HOME: the learning path ---------------- */

const OFFSETS = [0, 55, 80, 55, 0, -55, -80, -55]
const UNIT_COLORS = [
  { bg: 'bg-brand', border: 'border-brand-dark', ring: 'ring-brand/25', btn: 'bg-brand border-brand-dark' },
  { bg: 'bg-violet-500', border: 'border-violet-700', ring: 'ring-violet-500/25', btn: 'bg-violet-500 border-violet-700' },
  { bg: 'bg-sky-500', border: 'border-sky-700', ring: 'ring-sky-500/25', btn: 'bg-sky-500 border-sky-700' },
]

function Node({ label, status, offset, onClick, color, icon, sub }) {
  const look = {
    done: 'bg-amber-400 border-amber-600 text-white',
    available: `${color.btn} text-white`,
    locked: 'bg-slate-200 border-slate-300 text-slate-400',
    soon: 'bg-slate-200 border-slate-300 text-slate-400',
  }[status]
  const ico = icon || { done: '✓', available: '★', locked: '🔒', soon: '🔒' }[status]
  return (
    <div className="flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
      <div className="relative">
        {status === 'available' && (
          <div className="absolute -top-11 left-1/2 whitespace-nowrap rounded-xl border-2 border-slate-200 bg-white px-3 py-1 text-sm font-extrabold uppercase text-slate-700 shadow-sm animate-bob">
            Start
          </div>
        )}
        <button
          onClick={onClick}
          aria-label={label}
          className={`flex h-[72px] w-[72px] items-center justify-center rounded-full border-b-[6px] text-3xl font-black transition active:translate-y-[3px] active:border-b-[3px] ${look} ${
            status === 'available' ? `ring-[6px] ${color.ring}` : ''
          } ${status === 'locked' && icon ? 'grayscale' : ''}`}
        >
          {ico}
        </button>
      </div>
      <div className={`mt-2 max-w-[9rem] text-center text-sm font-extrabold ${status === 'soon' || status === 'locked' ? 'text-slate-400' : 'text-slate-700'}`}>
        {label}
        {sub && <div className="text-[10px] font-bold uppercase tracking-wider">{sub}</div>}
      </div>
    </div>
  )
}

// Practice exam: open for everyone, any time.
function ExamCard({ exam, progress, onStart }) {
  const { lang } = useApp()
  const hi = lang === 'hi'
  const best = progress.exams[exam.id]?.best
  return (
    <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
      <div className="flex items-center gap-4">
        <div className="text-4xl">📝</div>
        <div className="flex-1">
          <div className="text-lg font-black text-slate-800">{tx(exam, 'title', lang)}</div>
          <div className="text-sm text-slate-500">
            {exam.questions.length} {hi ? 'questions' : 'questions'} · {exam.total} {hi ? 'points' : 'points'} · {hi ? 'pass' : 'pass'}: {exam.pass}
            {best && (
              <strong className="text-amber-600">
                {' '}
                · {hi ? 'best grade' : 'best grade'}: {best.grade.toFixed(1)}
              </strong>
            )}
          </div>
        </div>
      </div>
      <Btn className="mt-4 w-full" variant="purple" onClick={() => onStart(exam.id)}>
        {hi ? 'Practice exam kholo' : 'Open the practice exam'}
      </Btn>
    </div>
  )
}

export function HomeTab({ progress, onStartLesson, onStartSession, onStartExam }) {
  const { api, lang } = useApp()
  const hi = lang === 'hi'
  const [toast, setToast] = useState(null)
  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2400)
  }
  const track = tracks.find((tr) => tr.id === progress.track) || tracks[0]
  const unlocked = isTrackUnlocked(track, progress.completed)

  const onLocked = (status) =>
    showToast(
      status === 'soon'
        ? hi
          ? 'Yeh lesson abhi bana nahi hai.'
          : "This lesson isn't built yet."
        : hi
          ? 'Pehle pichla lesson khatam karo (ya unit ka test do).'
          : 'Finish the lesson before this one first (or take the unit test).',
    )

  const startTest = (unit) => {
    const keys = shuffle(testOutKeys(unit)).slice(0, 10)
    onStartSession({ mode: 'test', track: track.id, unit, items: keys.map(itemFromKey) })
  }
  const startBoss = (unit) => onStartSession({ mode: 'boss', unit, items: unit.boss.tasks.map((_, i) => itemFromKey(`boss:${unit.id}#${i}`)) })

  return (
    <div className="space-y-8">
      {/* Track switcher */}
      <div className="grid grid-cols-4 gap-2">
        {tracks.map((tr) => {
          const open = isTrackUnlocked(tr, progress.completed)
          return (
            <button
              key={tr.id}
              onClick={() => api.set({ track: tr.id })}
              className={`rounded-2xl border-2 border-b-4 px-1 py-2 text-xs font-extrabold ${
                tr.id === track.id ? 'border-sky-400 bg-sky-50 text-sky-700' : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              <div className={`text-2xl ${open ? '' : 'grayscale'}`}>{tr.emoji}</div>
              {tr.title}
              {!open && ' 🔒'}
            </button>
          )
        })}
      </div>

      {(!unlocked || track.units.length === 0) && (
        <div className="flex items-center gap-4 rounded-3xl border-2 border-slate-200 bg-white/60 p-5">
          <div className="text-5xl grayscale">{track.emoji}</div>
          <div>
            <div className="text-lg font-black text-slate-500">
              {unlocked ? '' : '🔒 '}
              {track.title}
            </div>
            <div className="text-sm text-slate-500">{tx(track, 'lockedNote', lang)}</div>
          </div>
        </div>
      )}

      {unlocked &&
        track.units.map((u, ui) => {
          const color = UNIT_COLORS[ui % UNIT_COLORS.length]
          const done = unitDone(u, progress.completed)
          const bs = u.boss ? bossStatus(u, progress.completed) : null
          return (
            <section key={u.id}>
              <div className={`rounded-3xl border-b-4 ${color.border} ${color.bg} p-5 text-white`}>
                <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">
                  {track.emoji} {track.title} · Unit {ui + 1}
                </div>
                <div className="text-2xl font-black">{tx(u, 'title', lang)}</div>
                <div className="text-sm opacity-90">{tx(u, 'subtitle', lang)}</div>
                {!done && (
                  <button onClick={() => startTest(u)} className="mt-3 rounded-xl border-2 border-white/60 px-3 py-1 text-xs font-extrabold uppercase tracking-wide hover:bg-white/10">
                    ⏭️ {hi ? 'Pehle se aata hai? Test do' : 'Already know this? Test out'}
                  </button>
                )}
              </div>
              <div className="mt-14 flex flex-col items-center gap-10">
                {u.lessons.map((l, i) => {
                  const st = lessonStatus(track, l, progress.completed)
                  return (
                    <Node
                      key={l.id}
                      label={l.title}
                      status={st}
                      color={color}
                      sub={st === 'soon' ? 'soon' : null}
                      offset={OFFSETS[i % OFFSETS.length]}
                      onClick={() => (st === 'done' || st === 'available' ? onStartLesson(l.id) : onLocked(st))}
                    />
                  )
                })}
                {u.boss && (
                  <Node
                    label={`Boss: ${tx(u.boss, 'title', lang)}`}
                    status={bs}
                    color={{ btn: 'bg-violet-500 border-violet-700', ring: 'ring-violet-500/25' }}
                    icon={bs === 'done' ? '👑' : '🏰'}
                    offset={OFFSETS[u.lessons.length % OFFSETS.length]}
                    onClick={() =>
                      bs === 'locked'
                        ? showToast(hi ? 'Is unit ke saare lessons khatam karo, phir boss unlock hoga.' : 'Finish every lesson in this unit to unlock the boss.')
                        : startBoss(u)
                    }
                  />
                )}
              </div>
            </section>
          )
        })}

      {unlocked &&
        exams
          .filter((e) => e.track === track.id)
          .map((e) => <ExamCard key={e.id} exam={e} progress={progress} onStart={onStartExam} />)}

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
          <div className="rounded-2xl bg-slate-800 px-4 py-3 text-sm font-bold text-white shadow-lg animate-pop">{toast}</div>
        </div>
      )}
    </div>
  )
}

/* ---------------- PRACTICE ---------------- */

export function PracticeTab({ progress, onStart, onStartExam }) {
  const { lang } = useApp()
  const hi = lang === 'hi'
  const now = Date.now()
  const all = progress.mistakes.filter((m) => exercisesByKey[m.key])
  const due = all.filter((m) => m.due <= now)
  const resting = all.length - due.length
  const reviewKeys = Object.keys(exercisesByKey).filter((k) => progress.completed[exercisesByKey[k].lessonId])

  const startMistakes = () => onStart({ mode: 'mistakes', items: shuffle(due.map((m) => m.key)).slice(0, 10).map(itemFromKey) })
  const startReview = () => onStart({ mode: 'review', items: shuffle(reviewKeys).slice(0, 8).map(itemFromKey) })

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-slate-800">Practice</h1>
      <p className="text-slate-500">{hi ? 'Jitna chaaho practice karo. Koi limit nahi.' : 'Practise as much as you like. No limits, ever.'}</p>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="text-4xl">🩹</div>
          <div className="flex-1">
            <div className="text-lg font-black text-slate-800">{hi ? 'Mistakes pile' : 'Mistakes pile'}</div>
            <div className="text-sm text-slate-500">
              {all.length === 0
                ? hi
                  ? 'Khaali! Galat answers yahan aayenge.'
                  : 'Empty! Questions you get wrong will show up here.'
                : hi
                  ? `${due.length} abhi ready · ${resting} baad mein wapas aayenge. Har fix pe +15 XP.`
                  : `${due.length} ready now · ${resting} resting (they come back later to check you remember). +15 XP per fix.`}
            </div>
          </div>
        </div>
        <Btn className="mt-4 w-full" variant="red" disabled={due.length === 0} onClick={startMistakes}>
          {hi ? 'Galtiyan theek karo' : 'Fix my mistakes'}
        </Btn>
        {all.length > 0 && (
          <p className="mt-3 text-xs text-slate-400">
            {hi
              ? 'Spaced repetition: theek kiya → 1 din baad wapas → 3 din baad wapas → phir pile se bahar.'
              : 'Spaced repetition: fix it → back in 1 day → back in 3 days → then it leaves the pile.'}
          </p>
        )}
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="text-4xl">🎲</div>
          <div className="flex-1">
            <div className="text-lg font-black text-slate-800">{hi ? 'Random review' : 'Random review'}</div>
            <div className="text-sm text-slate-500">
              {reviewKeys.length === 0
                ? hi
                  ? 'Pehle ek lesson khatam karo.'
                  : 'Finish a lesson first, then you can review it here.'
                : hi
                  ? 'Khatam kiye lessons se mixed questions.'
                  : 'Mixed questions from lessons you finished.'}
            </div>
          </div>
        </div>
        <Btn className="mt-4 w-full" variant="blue" disabled={reviewKeys.length === 0} onClick={startReview}>
          {hi ? 'Review shuru karo' : 'Start review'}
        </Btn>
      </div>

      {exams.map((e) => (
        <ExamCard key={e.id} exam={e} progress={progress} onStart={onStartExam} />
      ))}
    </div>
  )
}

/* ---------------- STATS ---------------- */

export function StatsTab({ progress }) {
  const { lang } = useApp()
  const hi = lang === 'hi'
  const lvl = levelInfo(progress.xp)
  const N_DAYS = 14
  const days = [...Array(N_DAYS)].map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (N_DAYS - 1 - i))
    return { key: todayKey(d), day: d.toLocaleDateString('en-GB', { weekday: 'narrow' }), date: d.getDate(), today: i === N_DAYS - 1 }
  })
  const max = Math.max(progress.dailyGoal, ...days.map((d) => progress.xpByDay[d.key] || 0))
  const xp14 = days.reduce((s, d) => s + (progress.xpByDay[d.key] || 0), 0)
  const goalDays = days.filter((d) => (progress.xpByDay[d.key] || 0) >= progress.dailyGoal).length
  const lessonsDone = countLessons(progress.completed)
  const bossesDone = Object.keys(progress.completed).filter((k) => k.startsWith('boss:')).length
  const now = Date.now()
  const dueMistakes = progress.mistakes.filter((m) => exercisesByKey[m.key] && m.due <= now).length

  const perTrack = tracks.map((tr) => {
    const lessons = tr.units.flatMap((u) => u.lessons.filter((l) => l.practice))
    const bosses = tr.units.filter((u) => u.boss)
    const done = lessons.filter((l) => progress.completed[l.id]).length
    const bDone = bosses.filter((u) => progress.completed['boss:' + u.id]).length
    return { tr, total: lessons.length, done, bosses: bosses.length, bDone }
  })

  const tile = (emoji, value, label) => (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4">
      <div className="text-2xl font-black text-slate-800">
        {emoji} {value}
      </div>
      <div className="text-sm font-bold text-slate-400">{label}</div>
    </div>
  )

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-slate-800">Stats</h1>
      <div className="grid grid-cols-2 gap-3">
        {tile('⚡', progress.xp, hi ? 'Kul XP' : 'Total XP')}
        {tile('📚', lessonsDone, hi ? 'Lessons khatam' : 'Lessons done')}
        {tile('👑', bossesDone, hi ? 'Bosses jeete' : 'Bosses beaten')}
        {tile('🩹', progress.mistakes.length, dueMistakes > 0 ? (hi ? `Galtiyan (${dueMistakes} abhi ready)` : `Mistakes (${dueMistakes} ready now)`) : hi ? 'Galtiyan pile mein' : 'Mistakes in the pile')}
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-4 text-sm font-black text-slate-700">{hi ? 'Har track ki progress' : 'Progress per track'}</div>
        <div className="space-y-4">
          {perTrack.map(({ tr, total, done, bosses, bDone }) => (
            <div key={tr.id}>
              <div className="mb-1 flex items-baseline justify-between text-sm font-bold">
                <span className="text-slate-700">
                  {tr.emoji} {tr.title}
                </span>
                <span className="text-xs text-slate-400">
                  {done}/{total} {hi ? 'lessons' : 'lessons'} · 👑 {bDone}/{bosses}
                </span>
              </div>
              <Bar pct={total ? done / total : 0} color={done === total && total > 0 ? 'bg-amber-400' : 'bg-brand'} />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-2 flex justify-between text-sm font-bold">
          <span className="text-slate-700">
            {lvl.emoji} {lvl.name}
          </span>
          <span className="text-slate-400">{lvl.next ? `${lvl.next.min - progress.xp} XP to ${lvl.next.name}` : 'Top level!'}</span>
        </div>
        <Bar pct={lvl.pct} color="bg-amber-400" />
        <div className="mt-4 flex flex-wrap gap-2">
          {LEVELS.map((l, i) => (
            <span key={l.name} className={`rounded-full px-3 py-1 text-xs font-bold ${i <= lvl.index ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'}`}>
              {l.emoji} {l.name}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-3 text-sm font-black text-slate-700">
          Badges ({Object.keys(progress.badges).length}/{BADGES.length})
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {BADGES.map((b) => {
            const got = !!progress.badges[b.id]
            return (
              <div key={b.id} className={`rounded-2xl border-2 p-3 text-center ${got ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'}`} title={b.desc}>
                <div className={`text-3xl ${got ? '' : 'opacity-30 grayscale'}`}>{b.emoji}</div>
                <div className={`mt-1 text-xs font-extrabold ${got ? 'text-amber-700' : 'text-slate-400'}`}>{b.name}</div>
                <div className="mt-0.5 text-[10px] leading-tight text-slate-400">{b.desc}</div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-1 text-sm font-black text-slate-700">{hi ? 'Pichhle 14 din ka XP' : 'XP in the last 14 days'}</div>
        <div className="mb-4 text-xs text-slate-400">
          {hi ? `${xp14} XP · ${goalDays} din goal poora hua` : `${xp14} XP · goal reached on ${goalDays} day${goalDays === 1 ? '' : 's'}`}
        </div>
        <div className="relative flex h-[132px] items-end gap-1 border-b-2 border-slate-200">
          {/* dashed line = daily goal */}
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-amber-300" style={{ bottom: `${(progress.dailyGoal / max) * 112}px` }} />
          {days.map((d) => {
            const v = progress.xpByDay[d.key] || 0
            return (
              <div key={d.key} className="relative flex flex-1 flex-col items-center justify-end gap-0.5" title={`${d.key}: ${v} XP`}>
                <div className="text-[10px] font-bold text-slate-500">{v || ''}</div>
                <div
                  className={`bar-grow w-full rounded-t-md ${v >= progress.dailyGoal ? 'bg-brand' : 'bg-sky-400'}`}
                  style={{ height: `${(v / max) * 112}px`, minHeight: v ? 4 : 0 }}
                />
              </div>
            )
          })}
        </div>
        <div className="mt-1 flex gap-1">
          {days.map((d) => (
            <div key={d.key} className={`flex-1 text-center text-[10px] font-bold leading-tight ${d.today ? 'text-sky-600' : 'text-slate-400'}`}>
              {d.day}
              <br />
              {d.date}
            </div>
          ))}
        </div>
        <div className="mt-3 text-xs text-slate-400">
          {hi
            ? `Green = daily goal poora (${progress.dailyGoal} XP). Dashed line = goal.`
            : `Green = you reached your daily goal (${progress.dailyGoal} XP). Dashed line = the goal.`}
        </div>
      </div>
    </div>
  )
}

/* ---------------- SETTINGS ---------------- */

function Toggle({ on, onClick, label }) {
  return (
    <button onClick={onClick} aria-label={label} className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? 'bg-brand' : 'bg-slate-300'}`}>
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
    </button>
  )
}

const countLessons = (completed) => Object.keys(completed).filter((k) => !k.startsWith('boss:')).length

// Save progress to a file, or load it from one (e.g. to move from laptop to phone).
function BackupCard({ progress }) {
  const { api } = useApp()
  const fileRef = useRef(null)
  const [msg, setMsg] = useState(null) // { ok: boolean, text: string }

  const download = () => {
    const blob = new Blob([makeBackup(progress)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = backupFileName()
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg({ ok: true, text: `Saved ${backupFileName()} to your downloads.` })
  }

  const load = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still works
    if (!file) return
    try {
      const { progress: p, exportedAt } = readBackup(await file.text())
      const when = exportedAt ? new Date(exportedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown date'
      const ok = window.confirm(
        `Load this backup from ${when}?\n\nBackup: ${p.xp} XP, ${countLessons(p.completed)} lessons done.\nNow: ${progress.xp} XP, ${countLessons(progress.completed)} lessons done.\n\nYour current progress on this device will be replaced.`,
      )
      if (!ok) return
      api.restore(p)
      setMsg({ ok: true, text: `Backup loaded: ${p.xp} XP, ${countLessons(p.completed)} lessons done.` })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    }
  }

  return (
    <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
      <div className="text-lg font-black text-slate-800">💾 Backup</div>
      <div className="mb-4 text-sm text-slate-500">
        Your progress lives only in this browser. Save a backup file now and then, or use it to move your progress to your phone (save here, load there).
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Btn variant="blue" onClick={download}>
          ⬇️ Save backup
        </Btn>
        <Btn variant="secondary" onClick={() => fileRef.current?.click()}>
          ⬆️ Load backup
        </Btn>
      </div>
      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={load} />
      {msg && <p className={`mt-3 text-sm font-bold ${msg.ok ? 'text-lime-700' : 'text-rose-600'}`}>{msg.text}</p>}
    </div>
  )
}

export function SettingsTab({ progress }) {
  const { api } = useApp()
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-slate-800">Settings</h1>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="text-lg font-black text-slate-800">🗣️ Language</div>
        <div className="mb-4 text-sm text-slate-500">Explanations and feedback change language. Code always stays in English.</div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['en', 'English', 'A variable is a box…'],
            ['hi', 'Hinglish', 'Variable ek dabba hai…'],
          ].map(([id, name, sample]) => (
            <button
              key={id}
              onClick={() => api.set({ lang: id })}
              className={`rounded-2xl border-2 border-b-4 px-3 py-3 font-extrabold ${
                progress.lang === id ? 'border-sky-400 bg-sky-50 text-sky-700' : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              {name}
              <div className="text-xs font-semibold opacity-70">{sample}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="text-lg font-black text-slate-800">🎯 Daily goal</div>
        <div className="mb-4 text-sm text-slate-500">Just a target to aim for. You can always keep learning after you reach it.</div>
        <div className="grid grid-cols-3 gap-3">
          {[10, 20, 50].map((g) => (
            <button
              key={g}
              onClick={() => api.set({ dailyGoal: g })}
              className={`rounded-2xl border-2 border-b-4 py-3 font-extrabold ${
                progress.dailyGoal === g ? 'border-sky-400 bg-sky-50 text-sky-700' : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              {g} XP
              <div className="text-xs font-bold opacity-70">{g === 10 ? 'Chill' : g === 20 ? 'Regular' : 'Serious'}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div>
          <div className="text-lg font-black text-slate-800">🔊 Sounds</div>
          <div className="text-sm text-slate-500">Little sounds when you answer.</div>
        </div>
        <Toggle on={progress.sound} onClick={() => api.set({ sound: !progress.sound })} label="Toggle sound" />
      </div>

      <BackupCard progress={progress} />

      <div className="rounded-3xl border-2 border-rose-200 bg-white p-5">
        <div className="text-lg font-black text-slate-800">🗑️ Reset progress</div>
        <div className="mb-4 text-sm text-slate-500">Deletes all XP, finished lessons, badges and mistakes. This can't be undone.</div>
        <Btn
          variant="secondary"
          className="w-full !text-rose-500"
          onClick={() => window.confirm('Really delete ALL your progress? This cannot be undone.') && api.reset()}
        >
          Reset everything
        </Btn>
      </div>
    </div>
  )
}
