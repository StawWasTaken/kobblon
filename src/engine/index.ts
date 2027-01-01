/**
 * The Kobblon Engine.
 *
 * Everything a client needs to run an experience, and nothing about Kobblon
 * the website. Creator and the Launcher import this; the web app does not run
 * experiences at all, it points at them.
 */
export { Engine, type EngineOptions, type EngineEvents } from './engine'
export { Controller, type Solid, type ControllerState } from './controller'
export { Keyboard, stillIntent, type Intent } from './input'
export {
  K6, K6_PARTS, K6_POINTS, K6_FACE_SIZE, loadK6Source, forgetK6Source, fitToSocket,
  settleHats,
  type WornFit,
  type K6Part, type K6Look, type K6Motion, type K6Point,
} from './k6'
export { blockify, headshot, PLACES } from './body'
export { dressFrom, type WornLook, type Missing } from './dress'
export {
  BODY, COVERS, SIDES, PIXELS_PER_STON, templateFor, wrapToTemplate,
  drawTemplate, type BodyPart, type Clothing, type Side, type Template,
  type Region,
} from './clothes'
export {
  meshFormats, formatOf, carriesMaterials, loadMesh, hasSomethingToDraw,
  wearTexture, projectUv, frameMesh, lightForLooking, releaseMesh,
  lookFrom, LOOK_YAW, LOOK_PITCH, type MeshFormat,
} from './meshes'
export {
  buildWorld, buildExperience, readManifest, writeManifest, applyDecals, applyMeshes,
  layDecal, FACES, CLASSES,
  ZOOM_NEAR, ZOOM_FAR,
  type WorldManifest, type WorldBlock, type WorldGroup, type WorldPart, type BuiltWorld,
  type WorldDecal, type WorldSound, type WorldLight, type Vec3,
  type WorldNode, type WorldClass, type WorldScript, type WorldPrompt, type Placed,
  MOST_LIGHTS,
  type Face, type ExperienceManifest, type ExperienceBlock, type BuiltExperience,
} from './experience'
export { Prompts, type Showing, type Presser } from './prompts'
export { SoundService, type Playing } from './sound'
export {
  ChatService, LocalEcho, clean, muted, tintFor, NAME_TINTS, MOST_CHARACTERS,
  type ChatLine, type ChatKind, type ChatMark, type ChatTransport, type ChatEvents,
  type ScreenSay,
} from './chat'
export { ChatWindow } from './chatui'
export {
  BubbleBoard, BUBBLE_LOOK, MARK_LOOK, MARK_KINDS,
  type BubbleLook, type BubbleContents, type MarkLook,
} from './bubbles'
export { Someone, type Person, type PersonMotion } from './people'
export {
  MATERIALS, isMaterial, materialFor, TINTS, PLAIN, type Material, type PartLook,
} from './materials'
export { SHAPES, isShape, geometryFor, tiledGeometry, TRUSS_BAY, type Shape } from './shapes'
export {
  textureFor, bumpFor, reliefFor, heightFor, depthFor, setParallax, parallaxWanted,
  setTextureBase, setTextureQuality, TILES_PER_STON, PICTURED,
} from './textures'
export { buildSky, cutCross, Skybox, type Sky, type ResolveAsset } from './sky'
export { SOCKET_FOR, socketFor } from './k6'

/*
 * The two rigs, and the switch between them. The Workspace imports from
 * here, so it gets the switch rather than a hard-coded `new K6`.
 * `rigChoice()` is blocky until the new rig is finished: see `avatar.ts`
 * for the list of what is still missing on it.
 */
export {
  makeAvatar, rigChoice, useRig, K6Body as K6BodyRig,
  type Avatar, type Rig,
} from './avatar'
export { makeK6Body, PIECES_OF } from './k6body'
export {
  loadBundles, forgetBundles, buildBody, resolve, heightOf, bend,
  meshesOf, paintPiece, plantFeet, EQUIP_SLOTS, DEFAULT_BUNDLE,
  type BundleBook, type Body, type EquipSlot, type PieceSlot, type Detail,
} from './k6rig'
export { poseBody, rateFor, restPose, type Motion } from './k6motion'
export {
  EMOTES, EMOTE_LOOPS, EMOTE_SECONDS, isEmote, poseEmote, type Emote,
  CLIP_FADE_IN, CLIP_FADE_OUT,
  /* Asked for in round 125: the applications were reaching into
     `k6emotes` directly for these three. */
  resolveEmote, emoteWords, DANCES,
} from './k6emotes'
export {
  poseClip, loadClips, warmClips, clipsHere, forgetClips,
  type Clip, type ClipBook,
} from './k6clips'
export { faceAreaOf, headTexture, faceBox, type Area } from './k6skin'
export {
  BODY_SHAPES, PART_FOR_SLOT, SLOT_FOR_PART, shapeFor,
  type BodyShape, type WornShapes,
} from './bodyshapes'
export { STON, GRAVITY, K6_HEIGHT, K6_RADIUS } from './units'
