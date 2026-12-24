import * as THREE from 'three'
import type { BuiltWorld, Placed, WorldPrompt } from './experience'
import { K6_HEIGHT } from './units'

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
   * Work out what is on offer, from where the player is standing.
   *
   * **From the player's head, not the camera**, and that is a decision
   * rather than a detail. The first version measured the wall test
   * from the camera, which means swinging the camera round a corner
   * shows you what is behind the wall while your body is still on this
   * side of it. It is also why that check passed on its own and failed
   * in the suite: after two hundred other checks the camera is
   * somewhere else, and the answer changed with it. A guard whose
   * answer depends on where somebody is pointing is not a guard.
   *
   * `from` is the player's feet, which is what the controller reports.
   */
  step(dt: number, from: THREE.Vector3) {
    const eye = from.clone()
    // Head height, so a knee-high step is not a wall.
    eye.y += K6_HEIGHT * 0.9
    const near = new Map<string, Showing>()
    const where = new THREE.Vector3()

    for (const one of this.all) {
      const prompt = one.prompt
      if (prompt.on === false) continue
      one.on.getWorldPosition(where)
      const away = where.distanceTo(from)
      if (away > prompt.reach) continue
      // Absent means a wall hides it, so only `false` shows through one.
      if (prompt.sight !== false && this.blocked(where, eye, one.on)) continue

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
    return this.pressOne(now.prompt)
  }

  /** Let go before the hold was up: nothing happens, which is the point. */
  release(key: string) {
    return this.holding.delete(key)
  }

  /**
   * The cursor way in: press the prompt that was actually clicked.
   *
   * This used to look the prompt up and then call `press(key)`, which
   * fires whichever prompt with that key is nearest. The applications
   * put two on E and clicked the further one: the nearer one fired.
   * Clicking is not a key press and must not be routed through one.
   */
  /**
   * Which node a prompt hangs on.
   *
   * The watcher is handed the prompt and the engine needs the thing in
   * the scene, so that a seat on a moving car is followed rather than
   * read once. Identity, not a search by id: two seats in a World can
   * share everything a prompt says about itself.
   */
  nodeOf(prompt: WorldPrompt) {
    return this.all.find((each) => each.prompt === prompt)?.on ?? null
  }

  pressNode(node: THREE.Object3D) {
    const one = this.all.find((each) => each.on === node)
    if (!one) return false
    return this.pressOne(one.prompt)
  }

  /** Start or fire one named prompt, whatever else shares its key. */
  private pressOne(prompt: WorldPrompt) {
    if (prompt.on === false) return false
    if ((prompt.hold ?? 0) <= 0) { this.fire(prompt); return true }
    this.holding.set(prompt.key, { prompt, since: 0 })
    return true
  }

  private fire(prompt: WorldPrompt) {
    for (const run of this.watchers) {
      // One listener throwing is that listener's problem, not the World's.
      try { run(prompt, this.presser) } catch { /* never break the rest */ }
    }
  }

  /**
   * Is there anything between the eye and the prompt.
   *
   * The part the prompt hangs on does not count, and that is the whole
   * difficulty. A prompt sits at the MIDDLE of its part, so the part's
   * own front face is always between the eye and the point. The first
   * version answered that by stopping the ray half a ston short, which
   * only works while the part is under a ston across: the applications
   * tried 1, 2, 4 and 8 stons in the open with nothing in the way and
   * **none of them showed**.
   *
   * So the owner is skipped by name rather than by distance, and so is
   * anything invisible, because a part at transparency 1 is not drawn
   * and must not hide anything either.
   */
  private blocked(where: THREE.Vector3, eye: THREE.Vector3, on: THREE.Object3D) {
    if (!this.blockers.length) return false
    const from = eye
    const along = where.clone().sub(from)
    const far = along.length()
    if (far < 0.001) return false
    this.ray.set(from, along.normalize())
    // The full distance now, less a hair, because the part it hangs on
    // is skipped properly below rather than guessed at by pulling this in.
    this.ray.far = far - 0.01
    const owner = on.parent
    for (const hit of this.ray.intersectObjects(this.blockers, true)) {
      if (!this.drawn(hit.object)) continue
      if (owner && this.within(hit.object, owner)) continue
      return true
    }
    return false
  }

  /** Is this actually drawn, or is it invisible or see-through. */
  private drawn(one: THREE.Object3D) {
    if (!one.visible) return false
    for (let up: THREE.Object3D | null = one; up; up = up.parent) {
      if (!up.visible) return false
    }
    const material = (one as THREE.Mesh).material as THREE.Material | undefined
    if (material && (material.visible === false || material.opacity === 0)) return false
    return true
  }

  /** Is `one` the owner, or inside it. */
  private within(one: THREE.Object3D, owner: THREE.Object3D) {
    for (let up: THREE.Object3D | null = one; up; up = up.parent) {
      if (up === owner) return true
    }
    return false
  }
}
