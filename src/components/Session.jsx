// A round of exercises outside a normal lesson:
//   mistakes – your Mistakes pile      review – random questions
//   boss     – a unit's boss challenge test   – "test out" quiz to skip a unit
import { useEffect, useRef, useState } from 'react'
import { Btn, Rich, SessionHeader } from './ui.jsx'
import ExerciseFlow from './ExerciseFlow.jsx'
import { celebrate, playSound } from '../lib/fx.js'
import { tx } from '../lib/i18n.js'
import { preloadPython } from '../lib/python.js'
import { loadSql } from '../lib/sqlEngine.js'
import { useApp } from '../context.jsx'

export const BOSS_BONUS = 50
export const TEST_PASS = 0.8

export default function Session({ session, onExit }) {
  const { api, lang, sound } = useApp()
  const hi = lang === 'hi'
  const needsIntro = session.mode === 'boss' || session.mode === 'test'
  const [stage, setStage] = useState(needsIntro ? 'intro' : 'run')
  const [flow, setFlow] = useState([0, session.items.length])
  const [xp, setXp] = useState(0)
  const [fixed, setFixed] = useState(0)
  const score = useRef(0)
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    const types = session.items.map((i) => i.ex.type)
    if (types.includes('code')) preloadPython().catch(() => {})
    if (types.includes('sql')) loadSql().catch(() => {})
  }, [session])

  const onResult = (item, r, hints) => {
    const gain = api.answer(item, r, hints, session.mode)
    if (session.mode === 'mistakes' && r.correct && r.perfect && hints < 3) setFixed((f) => f + 1)
    if (session.mode === 'test' && r.correct && r.perfect && hints === 0) score.current += 1
    setXp((x) => x + gain)
  }

  const finish = () => {
    let win = true
    if (session.mode === 'boss') {
      api.award(BOSS_BONUS)
      setXp((x) => x + BOSS_BONUS)
      api.bossDone(session.unit.id)
    }
    if (session.mode === 'test') {
      win = score.current / session.items.length >= TEST_PASS
      if (win) api.testOut(session.track, session.unit.id)
    }
    setPassed(win)
    setStage('done')
    if (win) {
      celebrate()
      playSound('win', sound)
    }
  }

  const close = () => {
    if (stage !== 'run' || window.confirm(hi ? 'Rokna hai? Ab tak ka XP save hai.' : 'Stop now? Your XP so far is saved.')) onExit()
  }

  const boss = session.unit?.boss
  const color = session.mode === 'boss' ? 'bg-violet-500' : undefined

  return (
    <div className="min-h-screen">
      <SessionHeader pct={stage === 'done' ? 1 : stage === 'intro' ? 0 : flow[0] / flow[1]} xp={xp} onClose={close} color={color} />

      {stage === 'intro' && session.mode === 'boss' && (
        <div className="mx-auto max-w-xl px-4 pt-6 text-center animate-pop">
          <div className="text-7xl">{boss.emoji || '👑'}</div>
          <div className="mt-3 text-xs font-extrabold uppercase tracking-wider text-violet-500">Boss challenge</div>
          <h1 className="text-3xl font-black text-slate-800">{tx(boss, 'title', lang)}</h1>
          <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-slate-600">
            <Rich text={tx(boss, 'story', lang)} />
          </p>
          <p className="mt-4 text-sm font-bold text-slate-400">
            {session.items.length} {hi ? 'tasks' : 'tasks'} · +{BOSS_BONUS} XP bonus · 👑 badge
          </p>
          <Btn variant="purple" className="mt-8 w-full max-w-xs" onClick={() => setStage('run')}>
            {hi ? 'Boss se ladna hai!' : 'Fight the boss!'}
          </Btn>
        </div>
      )}

      {stage === 'intro' && session.mode === 'test' && (
        <div className="mx-auto max-w-xl px-4 pt-6 text-center animate-pop">
          <div className="text-7xl">⏭️</div>
          <h1 className="mt-3 text-3xl font-black text-slate-800">{hi ? 'Unit skip karna hai?' : 'Skip this unit?'}</h1>
          <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-slate-600">
            {hi
              ? `${session.items.length} questions. Kam se kam ${Math.ceil(session.items.length * TEST_PASS)} pehli baar mein, bina hint ke, sahi karo. Pass kiya toh is unit tak sab lessons unlock ho jayenge.`
              : `${session.items.length} questions. Get at least ${Math.ceil(session.items.length * TEST_PASS)} right on the first try, without hints. If you pass, every lesson up to here counts as done.`}
          </p>
          <Btn variant="blue" className="mt-8 w-full max-w-xs" onClick={() => setStage('run')}>
            {hi ? 'Test shuru karo' : 'Start the test'}
          </Btn>
        </div>
      )}

      {stage === 'run' && (
        <ExerciseFlow items={session.items} onResult={onResult} onFinish={finish} onProgress={(d, tot) => setFlow([d, tot])} noRetry={session.mode === 'test'} />
      )}

      {stage === 'done' && (
        <div className="mx-auto max-w-xl px-4 pt-6 text-center animate-pop">
          <div className="text-7xl">{session.mode === 'boss' ? '👑' : session.mode === 'test' ? (passed ? '🚀' : '🌱') : '💪'}</div>
          <h1 className="mt-3 text-3xl font-black text-slate-800">
            {session.mode === 'boss'
              ? hi
                ? 'Boss haar gaya!'
                : 'Boss defeated!'
              : session.mode === 'test'
                ? passed
                  ? hi
                    ? 'Pass! Unit skip ho gaya'
                    : 'Passed! Unit skipped'
                  : hi
                    ? 'Is baar nahi, koi baat nahi'
                    : 'Not this time, no worries'
                : hi
                  ? 'Practice ho gayi!'
                  : 'Practice done!'}
          </h1>
          {session.mode === 'test' && (
            <p className="mt-3 text-slate-600">
              {hi ? 'Score' : 'Score'}: <strong>{score.current}</strong> / {session.items.length}
              {!passed && (hi ? '. Lessons karke seekho, phir try karo!' : '. Do the lessons, then try again any time!')}
            </p>
          )}
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 text-2xl font-black text-amber-500">
            ⚡ +{xp} XP
          </div>
          {session.mode === 'mistakes' && (
            <p className="mt-4 text-slate-600">
              {hi ? `Tumne ${fixed} galtiyan theek ki. 🎉` : `You fixed ${fixed} mistake${fixed === 1 ? '' : 's'}. 🎉`}
            </p>
          )}
          <Btn className="mt-8 w-full max-w-xs" onClick={onExit}>
            Continue
          </Btn>
        </div>
      )}
    </div>
  )
}
