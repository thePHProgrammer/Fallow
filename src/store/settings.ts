import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type NoiseKind = 'white' | 'pink' | 'brown' | 'rain' | 'waves'

const DEFAULT_MIX: Record<NoiseKind, number> = {
  white: 0,
  pink: 0.15,
  brown: 0,
  rain: 0,
  waves: 0,
}

const DEFAULT_RADIO_VOLUME = 0.35

/** Where the wallpaper scene is set. */
export type ScenePlace = 'study' | 'ramen'

export interface TimerConfig {
  focusMinutes: number
  breakMinutes: number
  longBreakMinutes: number
  blocksPerLongBreak: number
}

interface SettingsState {
  calmMode: boolean
  timerConfig: TimerConfig
  // Per-channel gain, 0..1. Defaults are deliberately low.
  soundMix: Record<NoiseKind, number>
  /** Lofi radio volume, 0..1. The radio itself never autoplays. */
  radioVolume: number
  /** Which cozy scene fills the wallpaper. */
  place: ScenePlace
  setCalmMode: (on: boolean) => void
  setTimerConfig: (patch: Partial<TimerConfig>) => void
  setNoiseLevel: (kind: NoiseKind, level: number) => void
  setRadioVolume: (level: number) => void
  setPlace: (place: ScenePlace) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      calmMode: false,
      timerConfig: {
        focusMinutes: 25,
        breakMinutes: 5,
        longBreakMinutes: 15,
        blocksPerLongBreak: 4,
      },
      soundMix: DEFAULT_MIX,
      radioVolume: DEFAULT_RADIO_VOLUME,
      place: 'study',
      setCalmMode: (on) => set({ calmMode: on }),
      setTimerConfig: (patch) =>
        set((s) => ({ timerConfig: { ...s.timerConfig, ...patch } })),
      setNoiseLevel: (kind, level) =>
        set((s) => ({ soundMix: { ...s.soundMix, [kind]: level } })),
      setRadioVolume: (level) => set({ radioVolume: level }),
      setPlace: (place) => set({ place }),
    }),
    {
      name: 'fallow-settings',
      version: 3,
      // v0 → v1: soundMix gained rain and waves; keep the user's levels and
      // default the new channels to silent. v1 → v2: radioVolume added.
      // v2 → v3: scene place added (the study).
      migrate: (persisted) => {
        const s = persisted as SettingsState
        return {
          ...s,
          soundMix: { ...DEFAULT_MIX, ...(s?.soundMix ?? {}) },
          radioVolume: s?.radioVolume ?? DEFAULT_RADIO_VOLUME,
          place: s?.place ?? 'study',
        }
      },
    },
  ),
)
