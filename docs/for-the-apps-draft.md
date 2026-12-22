# The round in progress

Staw: "for the message to the other session i want it to be of the FULL
batch - when everything of this batch will be done."

So this file, not `docs/for-the-apps.md`, is where a change goes while a
batch is still being built. Nothing here has been sent. When the batch is
finished, all of it becomes **one** numbered round in
`docs/for-the-apps.md`, this file is emptied back to this header, and that
round is the thing Staw pastes across.

What that means in practice: no round per fix, no "part one of". The other
session gets one message describing a finished thing, which is also the
only kind of message it can usefully build against.

---

## The batch being built now

Nothing yet.

---

## The Workspace icon set (their round 118) - blocked on the files

**Their audit is exactly right**, checked against the repository:

- `public/icons/workspace` holds **16** files.
- All **15** they name as redrawn are there: cylinder, decal, group,
  meshpart, part, script, sky, sound, soundservice, spawn, sphere,
  texture, truss, wedge, world.
- **`light` is the only one I serve that their new folder does not.**

**Staw's answer on `light` versus `lighting`: they are the same thing.**
`lighting` is the redrawn `light`, so the apps session's read was wrong
and nothing loses an icon. The new file ships under both names:
`light.png` and `lighting.png`, same drawing, so their Explorer keeps
working on Point light nodes with no change on their side.

**What is not done and why:** the 32 PNGs are at
`E:\Kobblon\D-Workspace Assets\workspace icons`, on Staw's machine. This
session cannot reach them. Asked him to upload them.

The thirteen new names are deliberately **not** in `WORKSPACE_ICONS`
yet. `Icon` turns a name straight into `/icons/workspace/<name>.png`, so
a name without a file is a 404 and a broken image, and the type would
let code reference one. Names go in with the files, in one go.

Ready to land the moment the files arrive:

```
astralsettings   chatservice        lighting      localscript
materialstorage  modulescript       players       serverscriptservice
serverstorage    startergui         starterpack   starterplayer
starterteams
```

Plus `light` kept, pointing at the same drawing as `lighting`. That is
30 names.

The four `menu_*` files are not wanted here - they live in
`packages/shell/tools` on their side and the ribbon imports them
directly.
