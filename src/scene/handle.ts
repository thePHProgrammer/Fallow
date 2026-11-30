import type { CozySceneHandle } from './cozyScene'

/** The one live background scene, shared between the backdrop (which owns
 *  it) and the feeder button on the Focus sheet. */
let current: CozySceneHandle | null = null

export function setScene(scene: CozySceneHandle | null): void {
  current = scene
}

export function getScene(): CozySceneHandle | null {
  return current
}
