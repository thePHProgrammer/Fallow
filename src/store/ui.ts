import { create } from 'zustand'

/** The dock's sheets, in dock order (keep it stable — WCAG 3.2.3). */
export const SHEETS = ['focus', 'sound', 'board', 'habits', 'journal', 'field', 'settings'] as const
export type SheetId = (typeof SHEETS)[number]

/** Session-only UI state (not persisted). */
interface UiState {
  /** Whether the procedural noise mixer is currently sounding. */
  noiseOn: boolean
  /** The sheet open over the wallpaper, if any. */
  sheet: SheetId | null
  /** Browser fullscreen is on (keeps the screen awake too). */
  fullscreen: boolean
  setNoiseOn: (on: boolean) => void
  setSheet: (sheet: SheetId | null) => void
  setFullscreen: (on: boolean) => void
}

export const useUi = create<UiState>()((set) => ({
  noiseOn: false,
  sheet: null,
  fullscreen: false,
  setNoiseOn: (noiseOn) => set({ noiseOn }),
  setSheet: (sheet) => set({ sheet }),
  setFullscreen: (fullscreen) => set({ fullscreen }),
}))

/** Waves loud enough to hear → the bird heads out over the water. */
export const WAVES_THRESHOLD = 0.02
