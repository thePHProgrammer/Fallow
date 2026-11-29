import type { PixelSceneHandle } from './pixelScene'

/** The one live background scene, shared between the backdrop (which owns
 *  it) and the feeder button on the Focus sheet. */
let current: PixelSceneHandle | null = null

export function setScene(scene: PixelSceneHandle | null): void {
  current = scene
}

export function getScene(): PixelSceneHandle | null {
  return current
}
