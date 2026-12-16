// Sounds (made in code, no files needed) and confetti.
import confetti from 'canvas-confetti'

let ctx = null

function tone(freq, start, dur, type = 'sine', vol = 0.15) {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  const t = ctx.currentTime + start
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur)
}

export function playSound(name, on) {
  if (!on) return
  try {
    if (name === 'correct') {
      tone(660, 0, 0.12)
      tone(880, 0.1, 0.22)
    } else if (name === 'wrong') {
      tone(220, 0, 0.25, 'triangle', 0.12)
      tone(180, 0.12, 0.3, 'triangle', 0.12)
    } else if (name === 'win') {
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3))
    }
  } catch {
    /* sound not supported: ignore */
  }
}

export function celebrate() {
  // disableForReducedMotion: no confetti if the device asks for less motion
  confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, disableForReducedMotion: true })
}

export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
