# Kobblon textures, redrawn

## textures/
All 26 files, with the exact names and sizes: 13 colour maps (512 x 512) and 13 bumps (256 x 256), `.webp`.
They are greyscale, because the engine multiplies them by the colour the creator picked.
Every one wraps exactly. Contrast is between 25 and 36; `metal` went from 0.4 to 28.

### Read this about the bumps
The brief says "greyscale, mid-grey is flat". The engine does not read them that way: `materials.ts` loads every
`-bump` file as a **normal map**, and 10 of the 13 files shipping today are normal maps (blue-purple).
`brick`, `wood` and `planks` ship as greyscale, so they are lit wrongly today.
So the files in `textures/` are normal maps (green is up, as in `tools/engine/bumps.py`).
Do not run `bumps.py` over them: it would overwrite these with flatter ones made from the colour picture.
The greyscale heights the brief asked for are in `height maps/`, in case you want them. Don't put those in the game as `-bump`.

## clothing template/
Drawn at 585 x 559 with the boxes from the brief. The right arm and both legs were measured on the body models:
right limb = left 19, back 85, right 151, front 217 (top and bottom at 217). Edges with the same number touch on the body.
`kobblon-blank-585x559.png` is the same sheet with empty white boxes on a transparent background.
The site's download templates (`public/templates`) are a different sheet, 534 x 1077. They were not changed.

## Not done
Faces: the catalog faces are Staw's own drawings, so none were redrawn.

`source/` has the code that draws everything.
