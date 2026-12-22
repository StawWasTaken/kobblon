import * as THREE from 'three'
import type { BuiltWorld, Placed, WorldPrompt } from './experience'

/**
 * What you can walk up to and press.
 *
 * The engine's half of a ProximityPrompt, and only its half: which one
 * you are near enough to, whether a wall is in the way, how long you
 * have held it, and telling whoever is listening when it fires.
 *
 * **Drawing it is not here.** The applications have the HUD and it
 * stays theirs, the same way the output console does. This says what to
 * draw and never draws it.
 */

/** What is on offer right now, for one key. */
export type Showing = {
  prompt: WorldPrompt
  /** Where it is, so a label can be put over it. */
  at: THREE.Vector3
  /** How far away, in stons. */
  away: number
  /** 0 to 1 while somebody is holding it, 0 when nobody is. */
  held: number
}

/** Who pressed it. One player today, which is the honest answer. */
export type Presser = { id: string }

type Holding = { prompt: WorldPrompt; since: number }

export class Prompts {
  private all: Placed[] = []
  private shown = new Map<string, Showing>()
  private holding = new Map<string, Holding>()
  private watchers = new Set<(prompt: WorldPrompt, who: Presser) => void>()

  /** Who the presses are from. The local player, until there are more. */
  presser: Presser = { id: 'me' }

  /**
   * What a shot has to hit to count as blocked.
   *
   * Rebuilt per World rather than kept, because a World that has been
   * left must not be what the next one is measured against. That is the
   * trap this project keeps falling into and it would present here as
   * prompts in the new World hiding behind walls from the old one.
   */
  private blockers: THREE.Object3D[] = []
  private ray = new THREE.Raycaster()

  open(built: BuiltWorld | null) {
    this.clear()
    if (!built) return
    this.all = built.prompts
    this.blockers = [built.group]
  }

  clear() {
    this.all = []
    this.blockers = []
    this.shown.clear()
    this.holding.clear()
  }

  dispose() {
    this.clear()
    this.watchers.clear()
  }

  /** Tell me when one fires. Returns how to stop listening. */
  onTriggered(run: (prompt: WorldPrompt, who: Presser) => void) {
    this.watchers.add(run)
    return () => this.watchers.delete(run)
  }

  /** What to draw: one per key, the nearest. */
  showing(): Showing[] {
    return [...this.shown.values()]
  }

  /** What to draw for one key, if anything. */
  showingFor(key: string) {
    return this.shown.get(key) ?? null
  }

  /**
   * Work out what is on offer from where the camera and the player are.
   *
   * `from` is the player, because reach is how far somebody can stand
   * from a thing; `eye` is the camera, because whether a wall is in the
   * way is a question about what is being looked at.
   */
  step(dt: number, from: THREE.Vector3, eye: THREE.Camera) {
    const near = new Map<string, Showing>()
    const where = new THREE.Vector3()

    for (const one of this.all) {
      const prompt = one.prompt
      if (prompt.on === false) continue
      one.on.getWorldPosition(where)
      const away = where.distanceTo(from)
      if (away > prompt.reach) continue
      // Absent means a wall hides it, so only `false` shows through one.
      if (prompt.sight !== false && this.blocked(where, eye)) continue

      const had = near.get(prompt.key)
      // One at a time per key, and the nearest wins.
      if (had && had.away <= away) continue
      near.set(prompt.key, { prompt, at: where.clone(), away, held: 0 })
    }

    /*
     * A hold only survives while its own prompt is still the one on
     * offer. Walking away mid-hold drops it, which is the behaviour
     * everybody already expects, and it also stops a hold carrying over
     * onto a different prompt that happens to share the key.
     */
    for (const [key, hold] of [...this.holding]) {
      const now = near.get(key)
      if (!now || now.prompt !== hold.prompt) { this.holding.delete(key); continue }
      hold.since += dt
      const wanted = hold.prompt.hold ?? 0
      now.held = wanted > 0 ? Math.min(hold.since / wanted, 1) : 1
      if (hold.since >= wanted) {
        this.holding.delete(key)
        this.fire(hold.prompt)
      }
    }

    this.shown = near
  }

  /**
   * A key went down, or the cursor went down on one.
   *
   * A press with no hold fires at once. A press with a hold starts the
   * clock, and `step` finishes it.
   */
  press(key: string) {
    const now = this.shown.get(key)
    if (!now) return false
    if ((now.prompt.hold ?? 0) <= 0) { this.fire(now.prompt); return true }
    this.holding.set(key, { prompt: now.prompt, since: 0 })
    return true
  }

  /** Let go before the hold was up: nothing happens, which is the point. */
  release(key: string) {
    return this.holding.delete(key)
  }

  /** The cursor way in: press whichever prompt this node belongs to. */
  pressNode(node: THREE.Object3D) {
    const one = this.all.find((each) => each.on === node)
    if (!one) return false
    return this.press(one.prompt.key)
  }

  private fire(prompt: WorldPrompt) {
    for (const run of this.watchers) {
      // One listener throwing is that listener's problem, not the World's.
      try { run(prompt, this.presser) } catch { /* never break the rest */ }
    }
  }

  /** Is there anything between the eye and the prompt. */
  private blocked(where: THREE.Vector3, eye: THREE.Camera) {
    if (!this.blockers.length) return false
    const from = eye.getWorldPosition(new THREE.Vector3())
    const along = where.clone().sub(from)
    const far = along.length()
    if (far < 0.001) return false
    this.ray.set(from, along.normalize())
    this.ray.far = far - 0.5
    const hit = this.ray.intersectObjects(this.blockers, true)
    /*
     * A prompt sits on the part it belongs to, so the part itself is
     * always between the eye and the point. Anything nearer than the
     * prompt by more than a hair is a real wall; the part it is on is
     * not, which is why `far` is pulled in rather than compared here.
     */
    return hit.length > 0
  }
}
