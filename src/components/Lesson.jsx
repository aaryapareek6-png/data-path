// One lesson: Hook → Learn cards → Try it → Apply it → Recap.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn, Code, CountUp, Rich, SessionHeader, TableView } from './ui.jsx'
import { DbTable, RunOutput } from './exercises.jsx'
import ExerciseFlow from './ExerciseFlow.jsx'
import { celebrate, playSound } from '../lib/fx.js'
import { t, tx } from '../lib/i18n.js'
import { needsPackages, preloadPython, preparePackages, runPython } from '../lib/python.js'
import Chart from './Chart.jsx'
import { Charts } from './Exam.jsx'

// "📖 Ch 1.8 · p. 11" – where this lesson lives in the coursebook.
export function BookTag({ book }) {
  if (!book) return null
  return <span className="inline-block rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-extrabold text-violet-700">📖 Coursebook {book}</span>
}
import { loadSql, runSql } from '../lib/sqlEngine.js'
import { useApp } from '../context.jsx'

const FINISH_BONUS = 10

function BoxVisual({ name, value }) {
  return (
    <div className="flex justify-center py-2">
      <div className="w-44">
        <div className="relative z-10 mx-auto -mb-3 w-32 -rotate-3 rounded-lg bg-amber-400 px-2 py-1 text-center font-mono text-sm font-bold text-amber-900 shadow">
          {name}
        </div>
        <div className="flex h-24 items-center justify-center rounded-2xl border-4 border-amber-700/60 bg-amber-100 font-mono text-3xl font-extrabold text-amber-800">
          {value}
        </div>
        <div className="mt-2 flex justify-between px-1 text-[11px] font-bold text-slate-400">
          <span>↑ name (label)</span>
          <span>value (inside) ↑</span>
        </div>
      </div>
    </div>
  )
}

// Shows a list as numbered slots (position 0, 1, 2 …).
function ListVisual({ items }) {
  return (
    <div className="flex flex-wrap justify-center gap-2 py-2">
      {items.map((v, i) => (
        <div key={i} className="flex flex-col items-center">
          <div className="flex h-14 min-w-[4rem] items-center justify-center rounded-xl border-2 border-sky-300 bg-sky-50 px-2 font-mono font-bold text-sky-800">{v}</div>
          <div className="mt-1 font-mono text-xs font-bold text-slate-400">[{i}]</div>
        </div>
      ))}
    </div>
  )
}

// Pandas Learn cards: run the example for real so printed tables show as tables.
// Until it has run (first time: pandas is downloading), the written output is shown.
function PyCardResult({ code, output, files }) {
  const [res, setRes] = useState(null)
  useEffect(() => {
    let alive = true
    runPython(code, { files }).then((r) => alive && setRes(r))
    return () => {
      alive = false
    }
  }, [code, files])
  if (res && !res.error && res.segments) return <RunOutput out={{ py: res }} />
  return (
    <div className="rounded-2xl bg-slate-950 px-4 py-3 font-mono text-sm">
      <div className="mb-1 text-[10px] font-bold tracking-widest text-slate-500">OUTPUT (what you see on screen)</div>
      <pre className="overflow-x-auto text-lime-300">{output}</pre>
    </div>
  )
}

// Runs a SQL example from a Learn card and shows its real result.
function SqlCardResult({ code }) {
  const [res, setRes] = useState(null)
  useEffect(() => {
    let alive = true
    runSql(code).then((r) => alive && setRes(r))
    return () => {
      alive = false
    }
  }, [code])
  if (!res) return null
  if (res.error) return <div className="text-sm text-rose-500">{res.error}</div>
  return (
    <div>
      <div className="mb-1 text-[10px] font-bold tracking-widest text-slate-400">RESULT ({res.result.values.length} rows)</div>
      <div className="max-h-56 overflow-auto">
        <TableView table={res.result} small />
      </div>
    </div>
  )
}

export default function Lesson({ lesson, onExit }) {
  const { api, lang, sound } = useApp()
  const [stage, setStage] = useState('hook') // hook | learn | practice | recap
  const [card, setCard] = useState(0)
  const [flow, setFlow] = useState([0, lesson.practice.length + (lesson.apply ? 1 : 0)])
  const [xp, setXp] = useState(0)
  const clean = useRef(true)
  const tally = useRef({ asked: 0, right: 0, start: Date.now(), end: 0 }) // first tries only

  const items = useMemo(
    () => [
      ...lesson.practice.map((ex, i) => ({ key: `${lesson.id}#${i}`, ex, stage: 'practice' })),
      ...(lesson.apply ? [{ key: `${lesson.id}#apply`, ex: lesson.apply, stage: 'apply' }] : []),
    ],
    [lesson],
  )

  // Start loading Python / SQL while you read the cards.
  useEffect(() => {
    const all = [...items.map((i) => i.ex.type)]
    if (all.includes('code')) preloadPython().catch(() => {})
    // ML lessons: start downloading scikit-learn / numpy in the background
    const mlCode = [...items.map((i) => i.ex.solution || ''), ...lesson.learn.map((c) => (c.liveTable ? c.code : ''))]
      .filter(needsPackages)
      .join('\n')
    if (mlCode) preparePackages(mlCode).catch(() => {})
    if (all.includes('sql') || lesson.learn.some((c) => c.showTable)) loadSql().catch(() => {})
  }, [items])

  const bonusItems = useMemo(() => lesson.bonus.map((ex, i) => ({ key: `${lesson.id}#code${i}`, ex, stage: 'practice' })), [lesson])
  const [bonusDone, setBonusDone] = useState(false)

  const cards = lesson.learn.length
  const total = 1 + cards + flow[1] + 1
  const done = stage === 'hook' ? 0 : stage === 'learn' ? 1 + card : stage === 'practice' ? 1 + cards + flow[0] : total

  const onResult = (item, r, hints) => {
    const gain = api.answer(item, r, hints, 'lesson')
    if (!r.correct || !r.perfect || hints > 0) clean.current = false
    if (!item.retry) {
      tally.current.asked += 1
      if (r.correct && hints < 3) tally.current.right += 1
    }
    setXp((x) => x + gain)
  }

  const finish = () => {
    api.award(FINISH_BONUS)
    setXp((x) => x + FINISH_BONUS)
    api.lessonDone(lesson.id, clean.current)
    tally.current.end = Date.now()
    setStage('recap')
    celebrate()
    playSound('win', sound)
  }

  const close = () => {
    if (stage === 'recap' || stage === 'bonus' || window.confirm(t(lang, 'leaveLesson'))) onExit()
  }

  const c = lesson.learn[card]
  const hook = lesson.hook

  return (
    <div className="min-h-screen">
      <SessionHeader pct={done / total} xp={xp} onClose={close} />

      {stage === 'hook' && (
        <div className="mx-auto max-w-xl px-4 pb-10 pt-6 text-center animate-pop">
          <div className="text-7xl">{hook.emoji}</div>
          <div className="mt-4 text-xs font-extrabold uppercase tracking-wider text-brand">
            {t(lang, 'newLesson')} · ~{lesson.minutes || 4} {t(lang, 'minutes')}
          </div>
          <h1 className="mt-1 text-3xl font-black text-slate-800">{tx(hook, 'title', lang)}</h1>
          {lesson.book && (
            <div className="mt-2">
              <BookTag book={lesson.book} />
            </div>
          )}
          <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-slate-600">
            <Rich text={tx(hook, 'text', lang)} />
          </p>
          <Btn className="mt-8 w-full max-w-xs" onClick={() => setStage('learn')}>
            {t(lang, 'letsGo')}
          </Btn>
        </div>
      )}

      {stage === 'learn' && (
        <div className="mx-auto max-w-xl px-4 pb-10 pt-2" key={card}>
          <div className="space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm animate-pop sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-500">
                📖 {t(lang, 'learnCard')} {card + 1} {t(lang, 'of')} {cards}
              </span>
              <BookTag book={c.book || lesson.book} />
            </div>
            <h2 className="text-2xl font-black text-slate-800">{tx(c, 'title', lang)}</h2>
            <p className="text-lg leading-relaxed text-slate-600">
              <Rich text={tx(c, 'text', lang)} />
            </p>
            {c.visual?.type === 'box' && <BoxVisual name={c.visual.name} value={c.visual.value} />}
            {c.visual?.type === 'list' && <ListVisual items={c.visual.items} />}
            {c.chart && <Chart chart={c.chart} />}
            {c.charts && <Charts list={c.charts} />}
            {c.showTable && <DbTable name={c.showTable} />}
            {c.table && <TableView table={c.table} small />}
            {c.code && <Code code={c.code} output={c.liveTable ? undefined : c.output} lang={c.lang} />}
            {c.code && c.liveTable && <PyCardResult code={c.code} output={c.output} files={c.files} />}
            {c.code && c.lang === 'sql' && !c.noRun && <SqlCardResult code={c.code} />}
            {c.resultTable && (
              <div>
                <div className="mb-1 text-[10px] font-bold tracking-widest text-slate-400">RESULT</div>
                <TableView table={c.resultTable} small />
              </div>
            )}
          </div>
          <div className="mt-6 flex gap-3">
            {card > 0 && (
              <Btn variant="secondary" onClick={() => setCard(card - 1)}>
                {t(lang, 'back')}
              </Btn>
            )}
            <Btn className="flex-1" onClick={() => (card + 1 < cards ? setCard(card + 1) : setStage('practice'))}>
              {card + 1 < cards ? t(lang, 'gotIt') : t(lang, 'gotItPractise')}
            </Btn>
          </div>
        </div>
      )}

      {stage === 'practice' && <ExerciseFlow items={items} onResult={onResult} onFinish={finish} onProgress={(d, tot) => setFlow([d, tot])} />}

      {stage === 'bonus' && (
        <ExerciseFlow
          items={bonusItems}
          onResult={(item, r, hints) => {
            const gain = api.answer(item, r, hints, 'lesson')
            setXp((x) => x + gain)
          }}
          onFinish={() => {
            setBonusDone(true)
            setStage('recap')
          }}
        />
      )}

      {stage === 'recap' && (
        <div className="mx-auto max-w-xl px-4 pb-10 pt-4 text-center animate-pop">
          <div className="text-7xl animate-trophy">🏆</div>
          <h1 className="mt-3 text-3xl font-black text-slate-800">{t(lang, 'lessonComplete')}</h1>
          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-2 py-3 animate-rise" style={{ animationDelay: '0.15s' }}>
              <div className="text-2xl font-black text-amber-500">
                ⚡ <CountUp to={xp} />
              </div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">XP</div>
            </div>
            <div className="rounded-2xl border-2 border-lime-300 bg-lime-50 px-2 py-3 animate-rise" style={{ animationDelay: '0.3s' }}>
              <div className="text-2xl font-black text-lime-600">
                🎯 {tally.current.asked ? Math.round((100 * tally.current.right) / tally.current.asked) : 100}%
              </div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-lime-700">{lang === 'hi' ? 'Pehli baar sahi' : 'Right 1st try'}</div>
            </div>
            <div className="rounded-2xl border-2 border-sky-300 bg-sky-50 px-2 py-3 animate-rise" style={{ animationDelay: '0.45s' }}>
              <div className="text-2xl font-black text-sky-600">⏱️ {Math.max(1, Math.round((tally.current.end - tally.current.start) / 60000))}</div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700">{lang === 'hi' ? 'Minute' : 'Minutes'}</div>
            </div>
          </div>
          {clean.current && <div className="mt-3 text-sm font-extrabold text-lime-600">💯 {lang === 'hi' ? 'Perfect lesson! Koi galti nahi, koi hint nahi.' : 'Perfect lesson! No mistakes, no hints.'}</div>}
          <div className="mt-6 rounded-3xl border-2 border-slate-200 bg-white p-5 text-left shadow-sm">
            <div className="mb-3 text-xs font-extrabold uppercase tracking-wider text-brand">{t(lang, 'whatYouLearned')}</div>
            <ul className="space-y-3">
              {(tx(lesson, 'recap', lang) || []).map((r, i) => (
                <li key={i} className="flex gap-3 text-slate-700 animate-rise" style={{ animationDelay: `${0.6 + i * 0.15}s` }}>
                  <span className="text-brand">✔</span>
                  <span>
                    <Rich text={r} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {bonusItems.length > 0 && !bonusDone && (
            <button
              onClick={() => {
                preloadPython().catch(() => {})
                setStage('bonus')
              }}
              className="mt-4 w-full rounded-3xl border-2 border-b-4 border-sky-300 bg-sky-50 px-4 py-3 text-left text-sm font-bold text-sky-800"
            >
              💻 {lang === 'hi' ? 'Extra (optional): yahi cheez code mein karo' : 'Extra (optional): now do it in code'}
              <span className="block text-xs font-bold text-sky-600">{lang === 'hi' ? 'Exam mein code nahi aata, par project ke liye kaam aayega.' : "Code isn't in the exam, but it helps for your project."}</span>
            </button>
          )}
          <Btn className="mt-8 w-full max-w-xs" onClick={onExit}>
            {t(lang, 'continue')}
          </Btn>
        </div>
      )}
    </div>
  )
}
