// Runs a list of exercises one by one: answer → Check → feedback → Continue.
// Wrong answers come back once, later in the same round (before the Apply task).
import { useEffect, useState } from 'react'
import { Btn, Rich, TableView } from './ui.jsx'
import { DbTable, ExerciseView, TYPE_LABEL, advanceStep, answerText, canCheck, check, initialValue } from './exercises.jsx'
import Chart from './Chart.jsx'
import { Charts } from './Exam.jsx'
import { playSound } from '../lib/fx.js'
import { t, tx } from '../lib/i18n.js'
import { useApp } from '../context.jsx'

function AnswerBox({ ans }) {
  if (!ans) return null
  return ans.code || ans.pre ? (
    <pre className={`mt-1 whitespace-pre-wrap rounded-xl bg-white/80 px-3 py-2 text-sm text-slate-800 ${ans.code ? 'font-mono' : 'font-bold'}`}>{ans.text}</pre>
  ) : (
    <p className="mt-1 rounded-xl bg-white/80 px-3 py-2 font-bold text-slate-800">{ans.text}</p>
  )
}

export default function ExerciseFlow({ items, onResult, onFinish, onProgress, noRetry = false }) {
  const { lang, sound } = useApp()
  const [queue, setQueue] = useState(items)
  const [pos, setPos] = useState(0)
  const item = queue[pos]
  const ex = item.ex
  const [value, setValue] = useState(() => initialValue(ex))
  const [fb, setFb] = useState(null)
  const [checking, setChecking] = useState(false)
  const [simpler, setSimpler] = useState(false)
  const [hints, setHints] = useState(0)
  const [praise, setPraise] = useState('')

  useEffect(() => {
    onProgress?.(pos + (fb ? 1 : 0), queue.length)
  }, [pos, fb, queue.length])

  const hintList = tx(ex, 'hints', lang) || []
  const maxHints = hintList.length + 1 // last level = show the answer

  // Explain-it questions first show the model answer; by-hand questions go one step at a time.
  const showsModel = ex.type === 'explain' && !value.revealed
  const primary = () => {
    if (showsModel) return setValue({ ...value, revealed: true })
    if (ex.type === 'steps') {
      const v = advanceStep(ex, value)
      setValue(v)
      if (v.at === ex.steps.length) doCheck(v)
      return
    }
    doCheck(value)
  }

  const doCheck = async (value) => {
    setChecking(true)
    let r
    try {
      r = await check(ex, value, lang)
    } catch (e) {
      r = { correct: false, perfect: false, fails: [String(e)] }
    }
    setChecking(false)
    const pr = t(lang, 'praise')
    setPraise(pr[Math.floor(Math.random() * pr.length)])
    setFb(r)
    playSound(r.correct ? 'correct' : 'wrong', sound)
    if (!r.correct && !item.retry && !noRetry) {
      setQueue((q) => {
        const applyAt = q.findIndex((it, i) => i > pos && it.stage === 'apply')
        const at = applyAt === -1 ? q.length : applyAt
        return [...q.slice(0, at), { ...item, retry: true }, ...q.slice(at)]
      })
    }
    onResult?.(item, r, hints >= maxHints ? 3 : hints)
  }

  const next = () => {
    if (pos + 1 < queue.length) {
      setValue(initialValue(queue[pos + 1].ex))
      setPos(pos + 1)
      setFb(null)
      setSimpler(false)
      setHints(0)
    } else onFinish?.()
  }

  const shownAnswer = hints >= maxHints
  const ans = (fb && !fb.correct) || shownAnswer ? answerText(ex, lang) : null
  const labels = TYPE_LABEL[lang] || TYPE_LABEL.en
  const isCode = ex.type === 'code' || ex.type === 'sql'

  let barCls = 'border-slate-200 bg-white'
  if (fb) barCls = !fb.correct ? 'border-rose-200 bg-rose-100' : fb.perfect && !shownAnswer ? 'border-lime-200 bg-lime-100' : 'border-amber-200 bg-amber-100'

  return (
    <>
      <div className="px-4 pt-2" style={{ paddingBottom: 'calc(20rem + var(--kb, 0px))' }}>
        <div className="mx-auto max-w-2xl space-y-4" key={pos}>
          {item.stage === 'apply' && ex.intro && (
            <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 animate-pop">
              <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-amber-600">{t(lang, 'applyIt')}</div>
              <p className="text-slate-700">
                <Rich text={tx(ex, 'intro', lang)} />
              </p>
            </div>
          )}
          {item.stage === 'boss' && ex.intro && (
            <div className="rounded-2xl border-2 border-violet-200 bg-violet-50 p-4 animate-pop">
              <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-violet-600">{t(lang, 'bossTask')}</div>
              <p className="text-slate-700">
                <Rich text={tx(ex, 'intro', lang)} />
              </p>
            </div>
          )}
          {item.retry && <div className="text-xs font-extrabold uppercase tracking-wider text-rose-500">{t(lang, 'tryAgain')}</div>}
          <div className="text-xs font-extrabold uppercase tracking-wider text-sky-500">{labels[ex.type]}</div>
          {item.stage === 'practice' && ex.intro && (
            <h2 className="text-lg font-bold leading-snug text-slate-800">
              <Rich text={tx(ex, 'intro', lang)} />
            </h2>
          )}
          {ex.question && (
            <h2 className="text-xl font-extrabold leading-snug text-slate-800">
              <Rich text={tx(ex, 'question', lang)} />
            </h2>
          )}
          {ex.chart && <Chart chart={ex.chart} />}
          {ex.charts && <Charts list={ex.charts} />}
          {ex.showTable && <DbTable name={ex.showTable} />}
          {ex.table && <TableView table={ex.table} small />}
          <ExerciseView ex={ex} value={value} onChange={setValue} locked={!!fb} />

          {hints > 0 && (
            <div className="space-y-2 rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 animate-pop">
              {hintList.slice(0, Math.min(hints, hintList.length)).map((h, i) => (
                <p key={i}>
                  <strong>💡 {t(lang, 'hintN')} {i + 1}: </strong>
                  <Rich text={h} />
                </p>
              ))}
              {shownAnswer && (
                <div>
                  <strong>✅ {t(lang, 'answerLabel')}:</strong>
                  <AnswerBox ans={answerText(ex, lang)} />
                  {!fb && (
                    <p className="mt-2 text-xs">
                      <Rich text={tx(ex, 'explain', lang)} />
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom bar: Hint + Check, or the feedback panel */}
      <div
        className={`kb-bar fixed inset-x-0 bottom-0 z-30 max-h-[78vh] overflow-y-auto border-t-2 ${barCls} ${fb ? 'animate-slide-up' : ''}`}
        style={{ bottom: 'var(--kb, 0px)' }}
      >
        <div className="kb-tight mx-auto max-w-2xl space-y-3 px-4 py-4">
          {fb && fb.correct && (
            <div className={fb.perfect && !shownAnswer ? 'text-lime-800' : 'text-amber-800'}>
              <div className="origin-left text-xl font-extrabold animate-bounce-in">
                {shownAnswer ? `👍 ${t(lang, 'answerShownTitle')}` : fb.perfect ? `✅ ${praise}` : `👍 ${t(lang, 'almost')}`}
              </div>
              <p className="mt-1 text-sm">
                <Rich text={shownAnswer ? t(lang, 'answerShownText') : fb.perfect ? tx(ex, 'explain', lang) : t(lang, 'almostText')} />
              </p>
              {fb.note && <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-sky-800">💡 {fb.note}</p>}
            </div>
          )}
          {fb && !fb.correct && (
            <div className="space-y-2 text-rose-800">
              <div className="text-xl font-extrabold animate-shake">❌ {t(lang, 'notQuite')}</div>
              {fb.fails?.length > 0 && (
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'whatWentWrong')}</div>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                    {fb.fails.map((f, i) => (
                      <li key={i}>
                        <Rich text={f} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {ex.type === 'code' && fb.expected != null && !fb.error && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'yourOutput')}</div>
                    <pre className="mt-1 whitespace-pre-wrap rounded-xl bg-slate-900 px-3 py-2 font-mono text-xs text-lime-300">{fb.stdout || t(lang, 'noOutput')}</pre>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'expectedOutput')}</div>
                    <pre className="mt-1 whitespace-pre-wrap rounded-xl bg-slate-900 px-3 py-2 font-mono text-xs text-lime-300">{fb.expected}</pre>
                  </div>
                </div>
              )}
              {ex.type === 'sql' && fb.expectedTable && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {fb.table && (
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'yourResult')}</div>
                      <div className="mt-1 max-h-40 overflow-auto">
                        <TableView table={fb.table} small max={10} />
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'expectedResult')}</div>
                    <div className="mt-1 max-h-40 overflow-auto">
                      <TableView table={fb.expectedTable} small max={10} />
                    </div>
                  </div>
                </div>
              )}
              <p className="text-sm">
                <strong>{t(lang, 'why')}</strong>
                <Rich text={tx(ex, 'explain', lang)} />
              </p>
              {ans && ex.type !== 'explain' && (
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider">{t(lang, 'correctAnswer')}</div>
                  <AnswerBox ans={ans} />
                </div>
              )}
              {ex.simpler &&
                (simpler ? (
                  <div className="rounded-xl bg-white/80 p-3 text-sm text-slate-700 animate-pop">
                    <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-sky-600">{t(lang, 'simplerTitle')}</div>
                    <Rich text={tx(ex, 'simpler', lang)} />
                  </div>
                ) : (
                  <button onClick={() => setSimpler(true)} className="text-sm font-extrabold text-sky-700 underline underline-offset-4">
                    {t(lang, 'explainSimpler')}
                  </button>
                ))}
            </div>
          )}
          {!fb ? (
            <div className="flex gap-3">
              {hints < maxHints && !(ex.type === 'explain' && value.revealed) && (
                <Btn variant="secondary" onClick={() => setHints(hints + 1)} disabled={checking} className="whitespace-nowrap">
                  💡 {hints + 1 === maxHints ? t(lang, 'showAnswer') : `${t(lang, 'hint')} ${hints + 1}`}
                </Btn>
              )}
              <Btn className="flex-1" disabled={!canCheck(ex, value) || checking} onClick={primary}>
                {checking ? t(lang, 'checking') : t(lang, showsModel ? 'showModel' : ex.type === 'explain' ? 'saveMarks' : ex.type === 'steps' ? 'checkStep' : 'check')}
              </Btn>
            </div>
          ) : (
            <Btn className="w-full" variant={fb.correct ? (fb.perfect && !shownAnswer ? 'primary' : 'amber') : 'red'} onClick={next}>
              {t(lang, 'continue')}
            </Btn>
          )}
          {!fb && isCode && hints === 0 && (
            <p className="kb-hide text-center text-[11px] text-slate-400">
              {lang === 'hi' ? 'Hint lene par bhi XP milta hai, bas thoda kam.' : 'Hints are fine! You still get XP, just a little less.'}
            </p>
          )}
        </div>
      </div>
    </>
  )
}
