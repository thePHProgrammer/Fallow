import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react'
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
import { Logo } from './Logo'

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
const paths: Record<SheetId | 'fullscreen' | 'exitFullscreen' | 'close' | 'help', ReactNode> = {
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
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.3" />
      <circle cx="12" cy="16.8" r="0.4" fill="currentColor" />
    </>
  ),
}

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

/** Plain, everyday words for each button in the menu. */
const LABELS: Record<SheetId, string> = {
  focus: 'Timer',
  sound: 'Sounds',
  board: 'To-Do',
  habits: 'Habits',
  journal: 'Diary',
  field: 'Garden',
  settings: 'Settings',
}

/** One sentence per sheet: what it's for, in plain words. */
const HINTS: Record<SheetId, string> = {
  focus: 'Start a focus session. Work until the timer ends, then take a short break.',
  sound: 'Play rain, ocean waves or lofi music to help you focus.',
  board: 'Write down what you need to do, sorted by what’s urgent and what matters.',
  habits: 'Small things you want to do every day. Tick them off as you go.',
  journal: 'A private place to write your thoughts. Only you can see it.',
  field: 'Every focus session you finish grows a new plant here.',
  settings: 'Change the room, the timer length, and how calm things look.',
}

/** Each menu button gets its own soft colour, so they're easy to tell apart. */
const TINTS: Record<SheetId | 'help' | 'fullscreen', string> = {
  focus: '#ffb3a7',
  sound: '#b8d8ff',
  board: '#ffe08a',
  habits: '#b9ecc4',
  journal: '#f8c6f0',
  field: '#c9f0a0',
  settings: '#d9ccff',
  help: '#ffd3a8',
  fullscreen: '#cfe9ec',
}

const EMOJI: Record<SheetId, string> = {
  focus: '⏱️',
  sound: '🎧',
  board: '📝',
  habits: '✅',
  journal: '📔',
  field: '🌱',
  settings: '⚙️',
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

/** The name and logo, always in view, so you know where you are. Opens the welcome guide. */
function Brand() {
  const setHelp = useUi((u) => u.setHelp)
  return (
    <button className="brand" onClick={() => setHelp(true)} aria-label="Fallow, your cozy focus room — how to use it">
      <Logo size={44} />
      <span className="brand-text">
        <span className="brand-name">Fallow</span>
        <span className="brand-tag">your cozy focus room</span>
      </span>
    </button>
  )
}

/** First visit (or the Help button): what everything does, in plain words. */
function Welcome() {
  const setHelp = useUi((u) => u.setHelp)
  const setSheet = useUi((u) => u.setSheet)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHelp(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setHelp])

  return (
    <div className="welcome" role="dialog" aria-labelledby="welcome-title" ref={ref} tabIndex={-1}>
      <div className="welcome-head">
        <Logo size={64} />
        <div>
          <h2 id="welcome-title" className="welcome-title">
            Welcome to Fallow!
          </h2>
          <p className="welcome-sub">A cozy little room that helps you focus. Here’s what the buttons at the bottom do:</p>
        </div>
      </div>
      <ul className="welcome-list">
        {SHEETS.map((id) => (
          <li key={id}>
            <button className="welcome-item" style={{ '--tint': TINTS[id] } as CSSProperties} onClick={() => setSheet(id)}>
              <span className="welcome-emoji" aria-hidden="true">
                {EMOJI[id]}
              </span>
              <span>
                <strong>{LABELS[id]}</strong>
                <span className="welcome-hint">{HINTS[id]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="welcome-tip">
        💡 The menu hides when you’re not using it — just move your mouse or tap the screen to bring it back. Tap the girl or
        Mochi the robot to make them chat!
      </p>
      <button className="cute-btn" onClick={() => setHelp(false)}>
        Let’s go! ✨
      </button>
    </div>
  )
}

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
  const help = useUi((u) => u.help)
  const setHelp = useUi((u) => u.setHelp)

  return (
    <nav
      className="dock"
      data-hidden={hidden}
      aria-label="Menu"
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
          style={{ '--tint': TINTS[id] } as CSSProperties}
          aria-pressed={sheet === id}
          title={HINTS[id]}
          onClick={() => setSheet(sheet === id ? null : id)}
        >
          <span className="dock-icon">
            <Icon name={id} />
          </span>
          <span className="dock-label">{LABELS[id]}</span>
        </button>
      ))}
      <span className="dock-sep" aria-hidden="true" />
      <button
        className="dock-btn"
        style={{ '--tint': TINTS.help } as CSSProperties}
        aria-pressed={help}
        title="What does everything do?"
        onClick={() => setHelp(!help)}
      >
        <span className="dock-icon">
          <Icon name="help" />
        </span>
        <span className="dock-label">Help</span>
      </button>
      {'requestFullscreen' in document.documentElement && (
        <>
          <button
            className="dock-btn dock-btn-full"
            style={{ '--tint': TINTS.fullscreen } as CSSProperties}
            title={fullscreen ? 'Go back to the normal window' : 'Fill the whole screen (great for a second monitor)'}
            onClick={toggleFullscreen}
          >
            <span className="dock-icon">
              <Icon name={fullscreen ? 'exitFullscreen' : 'fullscreen'} />
            </span>
            <span className="dock-label">{fullscreen ? 'Exit full' : 'Full screen'}</span>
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
        <div>
          <h2 id="sheet-title" className="sheet-title">
            <span aria-hidden="true">{EMOJI[id]}</span> {LABELS[id]}
          </h2>
          <p className="sheet-hint">{HINTS[id]}</p>
        </div>
        <button className="sheet-close" onClick={onClose} aria-label="Close" title="Close">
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
  const help = useUi((u) => u.help)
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

  const hidden = idle && !sheet && !help && !dockFocused && !dockHovered

  return (
    <div
      className="chrome"
      data-idle={hidden}
      data-sheet={sheet !== null || help}
      onFocus={(e) => setDockFocused((e.target as HTMLElement).closest('.dock') !== null)}
      onBlur={() => setDockFocused(false)}
    >
      <Brand />
      <CornerClock />
      <Dock hidden={hidden} buttons={buttons} onHover={setDockHovered} />
      <div className="menu-hint" data-show={hidden} aria-hidden="true">
        Tap anywhere to open the menu ✨
      </div>
      {sheet && <Sheet id={sheet} onClose={close} />}
      {help && !sheet && <Welcome />}
    </div>
  )
}
