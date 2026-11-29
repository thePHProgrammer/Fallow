import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { SHEETS, useUi, type SheetId } from '../store/ui'
import { useClock, useNow } from '../store/timerClock'
import { TimerPanel } from './TimerPanel'
import { NoiseMixer } from './NoiseMixer'
import { BoardPanel } from './BoardPanel'
import { HabitsPanel } from './HabitsPanel'
import { JournalPanel } from './JournalPanel'
import { FieldPanel } from './FieldPanel'
import { SettingsPanel } from './SettingsPanel'
import { toggleFullscreen, useFullscreenSync, useWakeLock } from './AmbientMode'

/**
 * Wallpaper-first chrome: the scene fills the screen; a small clock sits in
 * a corner; a dock of icons fades in when you move or tap and fades out
 * again; each icon opens one sheet over the scene.
 */

const IDLE_MS = 3500

/** True once nothing has moved, tapped or typed for `ms`. */
function useIdle(ms: number): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), ms)
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), ms)
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'wheel'] as const
    for (const e of events) window.addEventListener(e, wake, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const e of events) window.removeEventListener(e, wake)
    }
  }, [ms])
  return idle
}

// --- Icons (inline, stroke-based, 24×24) --------------------------------------
const paths: Record<SheetId | 'fullscreen' | 'exitFullscreen' | 'close', ReactNode> = {
  focus: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9.5 2.5h5" />
    </>
  ),
  sound: (
    <>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </>
  ),
  board: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  habits: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </>
  ),
  journal: (
    <>
      <path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H6.5A1.5 1.5 0 0 1 5 19V4.5a1 1 0 0 1 1-1Z" />
      <path d="M5 17.5A1.5 1.5 0 0 1 6.5 16H18M9 8h5" />
    </>
  ),
  field: (
    <>
      <path d="M12 21v-9" />
      <path d="M12 12c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5ZM12 14.5c0-3-2.3-5-5.5-5 0 3 2.3 5 5.5 5Z" />
      <path d="M5 21h14" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  fullscreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  exitFullscreen: <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
}

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

const LABELS: Record<SheetId, string> = {
  focus: 'Focus',
  sound: 'Sound',
  board: 'Board',
  habits: 'Habits',
  journal: 'Journal',
  field: 'Field',
  settings: 'Settings',
}

function sheetBody(id: SheetId): ReactNode {
  switch (id) {
    case 'focus':
      return <TimerPanel />
    case 'sound':
      return <NoiseMixer />
    case 'board':
      return <BoardPanel />
    case 'habits':
      return <HabitsPanel />
    case 'journal':
      return <JournalPanel />
    case 'field':
      return <FieldPanel />
    case 'settings':
      return <SettingsPanel />
  }
}

// --- The pieces ------------------------------------------------------------------

/** A quiet clock in the corner: the time of day, or the focus countdown
 *  while a block runs. Opens the Focus sheet. */
function CornerClock() {
  const setSheet = useUi((u) => u.setSheet)
  const { clock, phaseLabel, phase } = useClock()
  const wall = useNow(phase === 'idle', 10_000)
  const running = phase !== 'idle'
  const time = running
    ? clock
    : new Date(wall).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <button
      className="corner-clock"
      data-running={running}
      onClick={() => setSheet('focus')}
      aria-label={running ? `${phaseLabel}, ${clock} — open focus timer` : `${time} — open focus timer`}
    >
      {running && <span className="corner-clock-label">{phaseLabel}</span>}
      <span className="corner-clock-time" role="timer" aria-live="off">
        {time}
      </span>
    </button>
  )
}

function Dock({
  hidden,
  buttons,
  onHover,
}: {
  hidden: boolean
  buttons: MutableRefObject<Map<SheetId, HTMLButtonElement>>
  onHover: (over: boolean) => void
}) {
  const sheet = useUi((u) => u.sheet)
  const setSheet = useUi((u) => u.setSheet)
  const fullscreen = useUi((u) => u.fullscreen)

  return (
    <nav
      className="dock"
      data-hidden={hidden}
      aria-label="Fallow"
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
    >
      {SHEETS.map((id) => (
        <button
          key={id}
          ref={(el) => {
            if (el) buttons.current.set(id, el)
          }}
          className="dock-btn"
          aria-label={LABELS[id]}
          aria-pressed={sheet === id}
          data-tip={LABELS[id]}
          onClick={() => setSheet(sheet === id ? null : id)}
        >
          <Icon name={id} />
        </button>
      ))}
      {'requestFullscreen' in document.documentElement && (
        <>
          <span className="dock-sep" aria-hidden="true" />
          <button
            className="dock-btn"
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            data-tip={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            onClick={toggleFullscreen}
          >
            <Icon name={fullscreen ? 'exitFullscreen' : 'fullscreen'} />
          </button>
        </>
      )}
    </nav>
  )
}

function Sheet({ id, onClose }: { id: SheetId; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  // Move focus into the sheet when it opens or changes.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [id])

  // One listener for the sheet's lifetime, reading the latest onClose.
  // (Re-subscribing on every render can drop the very Escape press that
  // caused the render: listeners added mid-dispatch aren't called.)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="sheet"
      data-wide={id === 'board' || id === 'field'}
      role="dialog"
      aria-labelledby="sheet-title"
      ref={ref}
      tabIndex={-1}
    >
      <div className="sheet-head">
        <h2 id="sheet-title" className="sheet-title">
          {LABELS[id]}
        </h2>
        <button className="sheet-close" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      <div className="sheet-body">{sheetBody(id)}</div>
    </div>
  )
}

export function WallpaperChrome() {
  const sheet = useUi((u) => u.sheet)
  const setSheet = useUi((u) => u.setSheet)
  const fullscreen = useUi((u) => u.fullscreen)
  const idle = useIdle(IDLE_MS)
  const [dockFocused, setDockFocused] = useState(false)
  const [dockHovered, setDockHovered] = useState(false)
  const buttons = useRef(new Map<SheetId, HTMLButtonElement>())
  const lastSheet = useRef<SheetId | null>(null)

  useFullscreenSync()
  useWakeLock(fullscreen)

  useEffect(() => {
    if (sheet) lastSheet.current = sheet
  }, [sheet])

  const close = () => {
    const was = lastSheet.current
    setSheet(null)
    // Hand focus back to the dock button that opened it.
    if (was) buttons.current.get(was)?.focus({ preventScroll: true })
  }

  const hidden = idle && !sheet && !dockFocused && !dockHovered

  return (
    <div
      className="chrome"
      data-idle={hidden}
      data-sheet={sheet !== null}
      onFocus={(e) => setDockFocused((e.target as HTMLElement).closest('.dock') !== null)}
      onBlur={() => setDockFocused(false)}
    >
      <CornerClock />
      <Dock hidden={hidden} buttons={buttons} onHover={setDockHovered} />
      {sheet && <Sheet id={sheet} onClose={close} />}
    </div>
  )
}
