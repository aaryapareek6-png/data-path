// Phone keyboard helper.
// When the on-screen keyboard opens, phones shrink the *visible* part of the page.
// We measure how much is hidden (--kb) so the bottom bar (Hint / Check) can sit
// just above the keyboard, and we scroll the line you are typing on into the middle
// of what's still visible, so the editor and its Run button stay in view.
import { useEffect } from 'react'

const isEditable = (el) =>
  !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type)))

// Scroll so that (1) the line you type on is visible and (2) as much as possible of
// the editor + Run button sits in the space between the top and the bottom bar.
export function keepInView() {
  const vv = window.visualViewport
  const active = document.activeElement
  if (!vv || !isEditable(active)) return
  const caret = document.querySelector('.cm-focused .cm-cursor') || active
  const block = active.closest('.kb-block') || active
  const bar = document.querySelector('.kb-bar')
  const barH = bar ? bar.getBoundingClientRect().height : 0
  const top = vv.offsetTop + 12
  const bottom = vv.offsetTop + vv.height - barH - 12
  const c = caret.getBoundingClientRect()
  const b = block.getBoundingClientRect()
  let dy = 0
  if (b.bottom > bottom) dy = Math.min(b.bottom - bottom, c.top - top) // show Run, but never push the caret off the top
  if (c.top - dy < top) dy = c.top - top
  if (c.bottom - dy > bottom) dy = c.bottom - bottom
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (Math.abs(dy) > 4) window.scrollBy({ top: dy, behavior: calm ? 'auto' : 'smooth' })
}

export function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    let tallest = vv.height
    let timer = null

    const update = () => {
      tallest = Math.max(tallest, vv.height)
      // iPhone: the page stays tall and the keyboard covers its bottom part.
      const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      // Android (with interactive-widget=resizes-content): the page itself gets shorter.
      const open = isEditable(document.activeElement) && (covered > 80 || vv.height < tallest * 0.75)
      root.style.setProperty('--kb', `${covered}px`)
      root.dataset.kb = open ? '1' : '0'
      if (open) {
        clearTimeout(timer)
        timer = setTimeout(keepInView, 150)
      }
    }

    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    window.addEventListener('focusin', update)
    // While typing with the keyboard open, keep following the cursor.
    const onType = () => {
      if (root.dataset.kb !== '1') return
      clearTimeout(timer)
      timer = setTimeout(keepInView, 60)
    }
    document.addEventListener('keyup', onType)
    window.addEventListener('focusout', () => setTimeout(update, 50))
    update()
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      window.removeEventListener('focusin', update)
      document.removeEventListener('keyup', onType)
      clearTimeout(timer)
    }
  }, [])
}
