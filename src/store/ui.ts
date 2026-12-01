import { create } from 'zustand'

/** The dock's sheets, in dock order (keep it stable — WCAG 3.2.3). */
export const SHEETS = ['focus', 'sound', 'board', 'habits', 'journal', 'field', 'settings'] as const
export type SheetId = (typeof SHEETS)[number]

const WELCOMED = 'fallow-welcomed'

function hasBeenWelcomed(): boolean {
  try {
    return localStorage.getItem(WELCOMED) === '1'
  } catch {
    return true
  }
}

function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOMED, '1')
  } catch {
    /* private mode: they'll just see the welcome again next time */
  }
}

/** Session-only UI state (not persisted). */
interface UiState {
  /** Whether the procedural noise mixer is currently sounding. */
  noiseOn: boolean
  /** The sheet open over the wallpaper, if any. */
  sheet: SheetId | null
  /** Browser fullscreen is on (keeps the screen awake too). */
  fullscreen: boolean
  /** The "how to use Fallow" welcome card is showing. */
  help: boolean
  setHelp: (on: boolean) => void
  setNoiseOn: (on: boolean) => void
  setSheet: (sheet: SheetId | null) => void
  setFullscreen: (on: boolean) => void
}

export const useUi = create<UiState>()((set) => ({
  noiseOn: false,
  sheet: null,
  fullscreen: false,
  help: !hasBeenWelcomed(),
  setHelp: (help) => {
    if (!help) markWelcomed()
    set(help ? { help, sheet: null } : { help })
  },
  setNoiseOn: (noiseOn) => set({ noiseOn }),
  setSheet: (sheet) => {
    if (sheet) markWelcomed()
    set(sheet ? { sheet, help: false } : { sheet })
  },
  setFullscreen: (fullscreen) => set({ fullscreen }),
}))

/** Waves loud enough to hear → the bird heads out over the water. */
export const WAVES_THRESHOLD = 0.02
