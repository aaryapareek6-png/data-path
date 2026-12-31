// Practice exam: answer everything first, hand in, then see model answers, mark yourself and get a grade.
import { useEffect, useMemo, useState } from 'react'
import { Btn, Rich, TableView } from './ui.jsx'
import Chart from './Chart.jsx'
import { AnswerArea, Checklist, ExerciseView, StepInput, initialValue, stepAnswer, stepFilled, stepOk } from './exercises.jsx'
import { examGrade, questionPoints } from '../lib/exam.js'
import { celebrate, playSound } from '../lib/fx.js'
import { tx } from '../lib/i18n.js'
import { useApp } from '../context.jsx'

const draftKey = (id) => `datapath-exam-${id}`

function loadDraft(exam) {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(exam.id)))
    if (d && Array.isArray(d.values) && d.values.length === exam.questions.length) return d
  } catch {
    /* no draft, or it can't be read */
  }
  return null
}

const answered = (q, v) => (q.type === 'mcq' ? v != null : q.type === 'explain' ? v.paper || v.text.trim().length > 0 : v.vals.some(stepFilled))
const pts = (n) => String(+n.toFixed(1))

export default function Exam({ exam, onExit }) {
  const { api, lang, sound } = useApp()
  const hi = lang === 'hi'
  const draft = useMemo(() => loadDraft(exam), [exam])
  const [values, setValues] = useState(() => draft?.values || exam.questions.map(initialValue))
  const [stage, setStage] = useState(draft?.stage || 'intro') // intro | run | review | done
  const [at, setAt] = useState(draft?.at || 0)

  // Keep your answers if you close the page halfway.
  useEffect(() => {
    try {
      if (stage === 'run' || stage === 'review') localStorage.setItem(draftKey(exam.id), JSON.stringify({ values, stage, at }))
      if (stage === 'done') localStorage.removeItem(draftKey(exam.id))
    } catch {
      /* storage full or blocked: ignore */
    }
  }, [values, stage, at, exam])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [stage, at])

  const set = (i, v) => setValues((vs) => vs.map((x, j) => (j === i ? v : x)))
  const scores = exam.questions.map((q, i) => questionPoints(q, values[i]))
  const total = scores.reduce((a, b) => a + b, 0)
  const grade = examGrade(total, exam)
  const passed = total >= exam.pass
  const left = exam.questions.filter((q, i) => !answered(q, values[i])).length

  const handIn = () => {
    const msg = hi ? `${left} question(s) khaali hain. Phir bhi submit karna hai?` : `${left} question${left === 1 ? ' is' : 's are'} still empty. Hand in anyway?`
    if (left === 0 || window.confirm(msg)) setStage('review')
  }
  const save = () => {
    api.examDone(exam.id, { points: total, grade, passed })
    setStage('done')
    if (passed) {
      celebrate()
      playSound('win', sound)
    }
  }

  const topicRows = Object.entries(exam.topics).map(([id, tp]) => {
    const idx = exam.questions.map((q, i) => (q.topic === id ? i : -1)).filter((i) => i >= 0)
    const got = idx.reduce((s, i) => s + scores[i], 0)
    const max = idx.reduce((s, i) => s + exam.questions[i].points, 0)
    return { id, tp, got, max }
  })

  const body = (q, i) => (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold leading-snug text-slate-800">
        <Rich text={tx(q, 'question', lang)} />
      </h2>
      {q.chart && <Chart chart={q.chart} />}
      {q.charts && <Charts list={q.charts} />}
      {q.table && <TableView table={q.table} small />}
      {q.formula && <div className="rounded-2xl bg-violet-50 px-4 py-3 text-center font-mono font-bold text-violet-800">{q.formula}</div>}
      {q.type === 'mcq' && <ExerciseView ex={q} value={values[i]} onChange={(v) => set(i, v)} locked={stage !== 'run'} />}
      {q.type === 'explain' && <AnswerArea value={values[i]} onChange={(v) => set(i, v)} disabled={stage !== 'run'} />}
      {q.type === 'steps' &&
        q.steps.map((s, k) => {
          const v = values[i].vals[k]
          const ok = stepOk(s, v)
          return (
            <div key={k} className="kb-block rounded-2xl border-2 border-slate-200 bg-white p-4">
              <p className="mb-3 font-bold text-slate-700">
                {String.fromCharCode(97 + k)}) <Rich text={tx(s, 'ask', lang)} />
              </p>
              <StepInput
                step={s}
                value={v}
                locked={stage !== 'run'}
                tone={stage === 'run' ? null : ok ? 'correct' : 'wrong'}
                onChange={(x) => set(i, { ...values[i], vals: values[i].vals.map((y, j) => (j === k ? x : y)) })}
              />
              {stage !== 'run' && (
                <p className={`mt-2 text-sm font-bold ${ok ? 'text-lime-700' : 'text-rose-600'}`}>
                  {ok ? '✓ ' : `${hi ? 'Jawab' : 'Answer'}: ${stepAnswer(s)}. `}
                  <Rich text={tx(s, 'why', lang) || ''} />
                </p>
              )}
            </div>
          )
        })}
    </div>
  )

  return (
    <div className="min-h-screen pb-10">
      <div className="sticky top-0 z-20 bg-[#f7f7f7]/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-4">
          <button onClick={onExit} aria-label="Close" className="text-2xl font-bold text-slate-400 hover:text-slate-600">
            ✕
          </button>
          <div className="flex-1 font-extrabold text-slate-700">📝 {tx(exam, 'title', lang)}</div>
          {stage === 'review' && (
            <div className="text-sm font-extrabold text-slate-600">
              {pts(total)} / {exam.total}
            </div>
          )}
        </div>
      </div>

      {stage === 'intro' && (
        <div className="mx-auto max-w-xl px-4 pt-4 text-center animate-pop">
          <div className="text-7xl">📝</div>
          <h1 className="mt-3 text-3xl font-black text-slate-800">{tx(exam, 'title', lang)}</h1>
          <p className="mx-auto mt-3 max-w-md text-lg text-slate-600">
            <Rich text={tx(exam, 'intro', lang)} />
          </p>
          <ul className="mx-auto mt-5 max-w-md space-y-3 rounded-3xl border-2 border-slate-200 bg-white p-5 text-left text-slate-700">
            {(tx(exam, 'rules', lang) || []).map((r, i) => (
              <li key={i} className="flex gap-3">
                <span className="text-brand">✔</span>
                <span>
                  <Rich text={r} />
                </span>
              </li>
            ))}
          </ul>
          <Btn className="mt-8 w-full max-w-xs" onClick={() => setStage('run')}>
            {hi ? 'Exam shuru karo' : 'Start the exam'}
          </Btn>
        </div>
      )}

      {stage === 'run' && (
        <div className="mx-auto max-w-2xl space-y-5 px-4">
          <div className="flex flex-wrap gap-1.5">
            {exam.questions.map((q, i) => (
              <button
                key={i}
                onClick={() => setAt(i)}
                aria-label={`Question ${i + 1}`}
                className={`h-9 w-9 rounded-lg border-2 text-sm font-extrabold ${i === at ? 'border-sky-500 bg-sky-500 text-white' : answered(q, values[i]) ? 'border-lime-400 bg-lime-50 text-lime-700' : 'border-slate-300 bg-white text-slate-500'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div key={at} className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-sky-500">
              {hi ? 'Question' : 'Question'} {at + 1} · {exam.questions[at].points} {hi ? 'points' : 'points'} · {tx(exam.topics[exam.questions[at].topic], 'name', lang)}
            </div>
            {body(exam.questions[at], at)}
          </div>
          <div className="flex gap-3 pt-2">
            <Btn variant="secondary" disabled={at === 0} onClick={() => setAt(at - 1)}>
              {hi ? 'Peeche' : 'Back'}
            </Btn>
            {at + 1 < exam.questions.length ? (
              <Btn className="flex-1" onClick={() => setAt(at + 1)}>
                {hi ? 'Agla question' : 'Next question'}
              </Btn>
            ) : (
              <Btn className="flex-1" variant="purple" onClick={handIn}>
                {hi ? 'Exam submit karo' : 'Hand in'}
              </Btn>
            )}
          </div>
        </div>
      )}

      {stage === 'review' && (
        <div className="mx-auto max-w-2xl space-y-6 px-4">
          <div className="rounded-3xl border-2 border-violet-200 bg-violet-50 p-5 text-slate-700">
            <div className="text-lg font-black text-violet-800">{hi ? 'Ab khud marks do' : 'Now mark your own exam'}</div>
            <p className="mt-1 text-sm">
              {hi
                ? 'Number aur choice wale questions app ne check kar liye. Likhe hue answers ko model answer se compare karo aur jo points tumhare jawab mein the, sirf wahi tick karo.'
                : 'The app has checked the numbers and choices. For the written answers, compare yours with the model answer and tick only the points you really had.'}
            </p>
          </div>
          {exam.questions.map((q, i) => (
            <div key={i} className="space-y-3 rounded-3xl border-2 border-slate-200 bg-white/60 p-4 sm:p-5">
              <div className="flex justify-between text-xs font-extrabold uppercase tracking-wider">
                <span className="text-sky-500">
                  {hi ? 'Question' : 'Question'} {i + 1}
                </span>
                <span className={scores[i] >= q.points ? 'text-lime-600' : scores[i] > 0 ? 'text-amber-600' : 'text-rose-500'}>
                  {pts(scores[i])} / {q.points} {hi ? 'points' : 'points'}
                </span>
              </div>
              {body(q, i)}
              {q.type === 'explain' && (
                <>
                  <div className="rounded-2xl border-2 border-violet-200 bg-violet-50 p-4">
                    <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-violet-600">Model answer</div>
                    <p className="text-slate-700">
                      <Rich text={tx(q, 'model', lang)} />
                    </p>
                  </div>
                  <Checklist ex={q} ticks={values[i].ticks} onToggle={(k) => set(i, { ...values[i], ticks: values[i].ticks.map((x, j) => (j === k ? !x : x)) })} />
                </>
              )}
              <p className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700">
                <Rich text={tx(q, 'explain', lang)} />
              </p>
            </div>
          ))}
          <Btn className="w-full" onClick={save}>
            {hi ? 'Mera grade dekho' : 'Show my grade'}
          </Btn>
        </div>
      )}

      {stage === 'done' && (
        <div className="mx-auto max-w-xl px-4 pt-4 text-center animate-pop">
          <div className="text-7xl">{passed ? '🎓' : '🌱'}</div>
          <h1 className="mt-3 text-3xl font-black text-slate-800">{passed ? (hi ? 'Pass!' : 'You passed!') : hi ? 'Abhi nahi, par close aa rahe ho' : 'Not yet, but now you know what to practise'}</h1>
          <div className="mx-auto mt-5 inline-block rounded-3xl border-2 border-amber-300 bg-amber-50 px-8 py-4">
            <div className="text-5xl font-black text-amber-500">{grade.toFixed(1)}</div>
            <div className="text-sm font-extrabold text-amber-700">
              {pts(total)} / {exam.total} {hi ? 'points' : 'points'} · {hi ? 'pass' : 'pass'}: {exam.pass}
            </div>
          </div>
          <div className="mt-6 space-y-3 rounded-3xl border-2 border-slate-200 bg-white p-5 text-left">
            {topicRows.map(({ id, tp, got, max }) => (
              <div key={id}>
                <div className="flex justify-between text-sm font-extrabold text-slate-700">
                  <span>{tx(tp, 'name', lang)}</span>
                  <span>
                    {pts(got)} / {max}
                  </span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full rounded-full ${got / max >= 0.7 ? 'bg-brand' : got / max >= 0.5 ? 'bg-amber-400' : 'bg-rose-400'}`} style={{ width: `${(100 * got) / max}%` }} />
                </div>
                {got / max < 0.7 && (
                  <div className="mt-1 text-xs font-bold text-slate-500">
                    {hi ? 'Dobara karo' : 'Redo'}: {tp.lessons.join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Btn className="mt-8 w-full max-w-xs" onClick={onExit}>
            Continue
          </Btn>
        </div>
      )}
    </div>
  )
}

export function Charts({ list }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {list.map((c, i) => (
        <Chart key={i} chart={c} />
      ))}
    </div>
  )
}
