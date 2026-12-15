import { useEffect } from 'react'
import { useTimer } from '../store/timer'
import { useUi } from '../store/ui'
import { useClock } from '../store/timerClock'
import { noiseEngine } from '../audio/noise'

/** Always mounted: drives phase transitions and the tab title from
 *  wall-clock time, whatever is (or isn't) open. When a focus block ends,
 *  the Focus sheet opens so the break picker is seen. */
export function TimerDriver() {
  const { now, clock, phase } = useClock()
  const endsAt = useTimer((s) => s.endsAt)

  useEffect(() => {
    if (endsAt !== null && now >= endsAt) {
      const timer = useTimer.getState()
      noiseEngine.chime()
      if (timer.phase === 'focus') {
        timer.completeFocus()
        useUi.getState().setSheet('focus')
      } else if (timer.phase === 'break') timer.endBreak()
    }
  }, [now, endsAt])

  useEffect(() => {
    document.title = phase === 'idle' ? 'Fallow · your cozy focus room' : `${clock} · Fallow`
  }, [clock, phase])

  return null
}

/** Keep the screen awake while `active`, where the browser supports it. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        ?.request('screen')
        .then((l) => {
          if (gone) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    acquire()
    // Wake locks drop when the tab is hidden; take it again on return.
    document.addEventListener('visibilitychange', acquire)
    return () => {
      gone = true
      void lock?.release()
      document.removeEventListener('visibilitychange', acquire)
    }
  }, [active])
}

/** Track browser fullscreen (it can also be left with Esc or F11). */
export function useFullscreenSync() {
  const setFullscreen = useUi((u) => u.setFullscreen)
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [setFullscreen])
}

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}
