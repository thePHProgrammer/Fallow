import { useEffect } from 'react'
import { useSettings } from './store/settings'
import { BirdBackdrop } from './components/BirdScene'
import { TimerDriver } from './components/AmbientMode'
import { WallpaperChrome } from './components/Wallpaper'

/** Fallow is a live wallpaper: the scene fills the screen, and everything
 *  else lives in sheets opened from a dock that hides when you're idle. */
export default function App() {
  const calmMode = useSettings((s) => s.calmMode)

  useEffect(() => {
    document.documentElement.dataset.calm = String(calmMode)
  }, [calmMode])

  return (
    <>
      <BirdBackdrop />
      <TimerDriver />
      <WallpaperChrome />
    </>
  )
}
