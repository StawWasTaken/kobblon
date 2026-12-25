"""
K6 Rig (v.04) - builds the 6-part character in Blender.

Run it from the Scripting workspace (Open > Run Script), or:
    blender --python build_k6_rig.py

Faces -Y, stands on Z = 0, centred on X. The character's left is +X.
Running it again replaces the previous K6_Rig and K6_Parts collections, so
move your own objects out of them first.

The extra limbs stand beside the avatar in K6_Parts. To swap one in, give it
the same location as the limb it replaces and hide or delete that limb.
Every limb shares the same joints, so limbs from any bundle can be mixed.

Clothing: Torso, arms and legs are unwrapped to the classic 585 x 559
shirt / pants template. Put the shirt texture on the torso + Arm_L + Arm_R and
the pants texture on the torso + Leg_L + Leg_R. The head has its own UV layout.
"""
import json
import math
import os

import bpy
from math import radians
from mathutils import Matrix, Vector

# ------------------------------------------------------------------ settings
COLLECTION = "K6_Rig"
PARTS_COLLECTION = "K6_Parts"   # swappable body parts, next to the avatar
BUILD_AVATAR = True             # False = leave the existing avatar alone
BUILD_PARTS = True              # female torso, athletic torso and arms
PARTS_X = 1.1                   # spacing between the avatar and part sets
EXPORT_DIR = ""                 # folder for the .glb files + bundles.json
HEIGHT = 2.0         # height with the head as drawn; HEAD_STRETCH adds to it
HEAD_STRETCH = 1.05  # 1 = head height as drawn
ARM_DROP = 20.0      # degrees the arms hang below the drawing's pose (0 = as drawn)
SUBDIV_LEVEL = 2     # 1 = about a quarter of the triangles
DEPTH_SCALE = 1.0    # >1 = chunkier side profile, <1 = flatter
CORNER_SCALE = 1.0   # >1 = rounder edges, <1 = crisper
HAND_SHOWING = 0.30  # higher = sleeves end higher up the arm (0.1 = longest)
UV_INSET = 1.5       # template pixels trimmed off each box, hides guide lines

# ------------------------------------------------------- reference -> Blender
# Shapes are traced in pixels from the reference silhouette (x right, y down).
CENTER_X, TOP_Y, GROUND_Y = 297.0, 26.0, 707.0
SCALE = HEIGHT / (GROUND_Y - TOP_Y)


def to_world(px, py, depth=0.0):
    return Vector(((px - CENTER_X) * SCALE,
                   depth * SCALE * DEPTH_SCALE,
                   (GROUND_Y - py) * SCALE))


def sym(half_width, y, depth):
    """Cross-section symmetric about the centre line."""
    return ((CENTER_X - half_width, y), (CENTER_X + half_width, y), depth)


# ---------------------------------------------------------------- part shapes
# sections: (edge point at -X side, edge point at +X side, half depth),
#           ordered from the bottom / hand / foot end to the top / joint end.
# caps:     centre of the closing cap at the (first, last) section.
# grid:     quads across the (width, depth).
# flat_base: keep the first cap exactly flat on Z = 0 (feet).
# drop:     degrees to swing the part inwards around its pivot.
# corner:   radius of the long edges, in reference pixels.
# bend:     knee / elbow position and the limb's lean there, in degrees from
#           vertical. Exported limbs are split here; see split_limb().
# Limbs are the +X (character left) side; the _R parts are mirrored copies.
HEAD = dict(
    pivot=(297, 181), grid=(4, 4), corner=26,
    caps=((297, 184), (297, 26)),
    sections=[sym(53, 178.5, 62), sym(71, 164, 78), sym(79, 140, 84),
              sym(81, 104, 84), sym(79.5, 66, 84), sym(74, 42, 79),
              sym(55, 31.5, 64)],
)
TORSO = dict(
    pivot=(297, 303), grid=(4, 3), corner=22,
    caps=((297, 425), (297, 181)),
    sections=[sym(47, 419, 42), sym(73, 404, 52), sym(86, 378, 57),
              sym(88, 344, 57), sym(85, 290, 56), sym(90, 254, 57),
              sym(89, 228, 57), sym(78, 200, 52), sym(52, 185, 41)],
)
# Same joints, origin and clothing boxes as TORSO, so it swaps straight in.
TORSO_FEMALE = dict(
    pivot=(297, 303), grid=(4, 3), corner=22,
    caps=((297, 425), (297, 181)),
    sections=[sym(50, 417.5, 41), sym(70, 406, 50), sym(81.5, 387, 54),
              sym(75, 363, 51), sym(67.2, 340, 48), sym(74.5, 309, 50),
              sym(87.5, 272, 54), sym(91.3, 243, 56), sym(86.5, 216, 55),
              sym(74, 197, 50), sym(52, 185, 41)],
)
TORSO_ATHLETIC = dict(
    pivot=(297, 303), grid=(4, 3), corner=22,
    caps=((297, 425), (297, 181)),
    sections=[sym(50, 417.5, 39), sym(66, 406.5, 46), sym(73, 387, 49),
              sym(74, 350, 49), sym(73, 316, 50), sym(76, 290, 53),
              sym(85, 272, 57), sym(90.5, 246, 60), sym(86.5, 217, 58),
              sym(74, 197, 52), sym(52, 185.5, 41)],
)
ARM = dict(
    pivot=(392, 250), grid=(3, 3), corner=18, drop=ARM_DROP,
    hand=HAND_SHOWING, bend=((458, 316), 34),
    caps=((503, 421), (380, 245)),
    sections=[((474, 419), (530, 409), 34), ((455, 408), (548, 384), 43),
              ((443, 392), (542, 356), 45), ((427, 362), (512, 308), 44),
              ((408, 320), (471, 260), 42), ((390, 283), (431, 225), 39),
              ((381, 264), (397, 227), 30)],
)
ARM_ATHLETIC = dict(
    pivot=(392, 250), grid=(3, 3), corner=18, drop=ARM_DROP,
    hand=HAND_SHOWING, bend=((458, 316), 34),
    caps=((502, 420), (379, 243)),
    sections=[((474, 418), (528, 409.5), 34), ((455, 407), (546.5, 388), 43),
              ((441, 389), (543, 361), 45), ((424, 356), (519, 320), 44),
              ((406, 314), (494, 287), 40), ((394, 286), (475, 258), 43),
              ((386, 276), (455, 225), 42), ((380, 263), (403, 219), 31)],
)
LEG = dict(
    pivot=(345, 415), grid=(3, 3), corner=20, flat_base=True,
    bend=((358, 561), 0),
    caps=((348, 707), (342, 399)),
    sections=[((322, 707), (376, 707), 41), ((311, 687), (400, 689), 50),
              ((304, 652), (409, 660), 52), ((307, 616), (410, 612), 52),
              ((312, 540), (405, 536), 50), ((307, 476), (397, 476), 48),
              ((308, 428), (384, 426), 43), ((316, 408), (364, 403), 33)],
)


def stretched(part, factor):
    """Copy of a part made taller, growing upwards from its pivot."""
    base = part["pivot"][1]

    def up(p):
        return (p[0], base + (p[1] - base) * factor)

    return dict(part, caps=tuple(up(c) for c in part["caps"]),
                sections=[(up(a), up(b), d) for a, b, d in part["sections"]])


def mirrored(part):
    """Copy of a +X limb on the -X side."""
    def flip(p):
        return (2 * CENTER_X - p[0], p[1])

    at, lean = part["bend"]
    return dict(part, pivot=flip(part["pivot"]), drop=-part.get("drop", 0),
                bend=(flip(at), -lean),
                caps=tuple(flip(c) for c in part["caps"]),
                sections=[(flip(b), flip(a), d) for a, b, d in part["sections"]])


# ------------------------------------------------------------------ geometry
def build_surface(part):
    """Return (points the smooth surface must pass through, quads, quad sides,
    grid index -> point lookup).

    The topology is a box grid: quads only, closed, no poles beyond the
    eight box corners. Side is one of front/back/left/right/bottom/top.
    """
    nx, ny = part["grid"]
    sections, radius = part["sections"], part["corner"] * CORNER_SCALE
    nz = len(sections) - 1
    points, index = [], {}

    def across(n, count, half):
        """Grid line n as -1..1: lines hug the corners, faces stay flat."""
        inner = max(0.35, 1 - 1.15 * radius / half)
        if n in (0, count):
            return -1.0 if n == 0 else 1.0
        return inner * (2 * (n - 1) / (count - 2) - 1)

    def vert(i, j, k):
        if (i, j, k) in index:
            return index[i, j, k]
        a, b, depth = sections[k]
        half = Vector((b[0] - a[0], b[1] - a[1])).length / 2
        u, v = across(i, nx, half), across(j, ny, depth)
        dome = 1 - max(abs(u), abs(v)) ** 4  # 0 on the outer ring
        if abs(u) == abs(v) == 1:            # round the corner off
            u *= 1 - 0.293 * min(1, radius / half)
            v *= 1 - 0.293 * min(1, radius / depth)
        t = (u + 1) / 2
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        if k in (0, nz):                     # dome the cap towards its centre
            cx, cy = part["caps"][0 if k == 0 else 1]
            x += (cx - (a[0] + b[0]) / 2) * dome
            y += (cy - (a[1] + b[1]) / 2) * dome
        index[i, j, k] = len(points)
        points.append(to_world(x, y, v * depth))
        return index[i, j, k]

    quads, sides = [], []

    def quad(side, *corners):
        quads.append([vert(*c) for c in corners])
        sides.append(side)

    for k in range(nz):
        for i in range(nx):
            quad("front", (i, 0, k), (i+1, 0, k), (i+1, 0, k+1), (i, 0, k+1))
            quad("back", (i+1, ny, k), (i, ny, k), (i, ny, k+1), (i+1, ny, k+1))
        for j in range(ny):
            quad("left", (nx, j, k), (nx, j+1, k), (nx, j+1, k+1), (nx, j, k+1))
            quad("right", (0, j+1, k), (0, j, k), (0, j, k+1), (0, j+1, k+1))
    for i in range(nx):
        for j in range(ny):
            quad("bottom", (i, j+1, 0), (i+1, j+1, 0), (i+1, j, 0), (i, j, 0))
            quad("top", (i, j, nz), (i+1, j, nz), (i+1, j+1, nz), (i, j+1, nz))
    if part.get("drop"):
        pivot = to_world(*part["pivot"])
        turn = Matrix.Rotation(radians(part["drop"]), 3, "Y")
        points = [pivot + turn @ (p - pivot) for p in points]
    return points, quads, sides, index


def fit_cage(targets, quads, iterations=40):
    """Subdivision shrinks a mesh. Push the cage out so that the *smoothed*
    surface, not the cage, passes through the traced points."""
    near = [set() for _ in targets]
    diagonal = [[] for _ in targets]
    for q in quads:
        for c in range(4):
            near[q[c]].update((q[c - 1], q[(c + 1) % 4]))
            diagonal[q[c]].append(q[(c + 2) % 4])
    cage = [p.copy() for p in targets]
    for _ in range(iterations):
        smooth = []
        for i, p in enumerate(cage):         # Catmull-Clark limit position
            n = len(near[i])
            total = p * n * n
            for e in near[i]:
                total = total + cage[e] * 4
            for f in diagonal[i]:
                total = total + cage[f]
            smooth.append(total / (n * (n + 5)))
        cage = [p + (t - s) * 1.4 for p, t, s in zip(cage, targets, smooth)]
    return cage


# ----------------------------------------------------------------------- UVs
# Classic clothing template: top-left corner and size of each box, in pixels.
# "left"/"right" are the character's own, as in the rest of this script.
TEMPLATE_SIZE = (585, 559)
TORSO_BOXES = {
    "top": (231, 8, 128, 64), "bottom": (231, 204, 128, 64),
    "right": (165, 74, 64, 128), "front": (231, 74, 128, 128),
    "left": (361, 74, 64, 128), "back": (427, 74, 128, 128),
}
RIGHT_LIMB_BOXES = {
    "top": (217, 289, 64, 64), "bottom": (217, 485, 64, 64),
    "left": (19, 355, 64, 128), "back": (85, 355, 64, 128),
    "right": (151, 355, 64, 128), "front": (217, 355, 64, 128),
}
LEFT_LIMB_BOXES = {
    "top": (308, 289, 64, 64), "bottom": (308, 485, 64, 64),
    "front": (308, 355, 64, 128), "left": (374, 355, 64, 128),
    "back": (440, 355, 64, 128), "right": (506, 355, 64, 128),
}


def clothing_uvs(points, quads, sides, index, grid, boxes, hand=None):
    """Fit each side of the part exactly into its clothing template box.
    Positions inside a box follow distance along the surface. `hand` is the
    share of the limb given to the lowest 10% of the box, below the sleeve."""
    nx, ny = grid
    nz = max(k for _, _, k in index)
    cell = {p: ijk for ijk, p in index.items()}

    def fractions(line):
        """0..1 distance along a line of grid cells, keyed by cell."""
        steps = [0.0]
        for a, b in zip(line, line[1:]):
            steps.append(steps[-1] + (points[index[a]] - points[index[b]]).length)
        return {c: d / steps[-1] for c, d in zip(line, steps)}

    ring = [(i, j) for i in range(nx + 1) for j in range(ny + 1)
            if i in (0, nx) or j in (0, ny)]
    columns = [fractions([(i, j, k) for k in range(nz + 1)]) for i, j in ring]
    height = [sum(c[i, j, k] for c, (i, j) in zip(columns, ring)) / len(ring)
              for k in range(nz + 1)]
    if hand:
        height = [h * 0.1 / hand if h < hand
                  else 0.1 + (h - hand) * 0.9 / (1 - hand) for h in height]

    def locate(side, c):
        i, j, k = c
        along_x = [(n, j, k) for n in range(nx + 1)]
        along_y = [(i, n, k) for n in range(ny + 1)]
        if side in ("top", "bottom"):
            v = fractions(along_y)[c]
            return fractions(along_x)[c], v if side == "top" else 1 - v
        u = fractions(along_x if side in ("front", "back") else along_y)[c]
        return (u if side in ("front", "left") else 1 - u), height[k]

    uvs = []
    for q, side in zip(quads, sides):
        x, y, w, h = boxes[side]
        x, y, w, h = x + UV_INSET, y + UV_INSET, w - 2 * UV_INSET, h - 2 * UV_INSET
        face = []
        for p in q:
            u, v = locate(side, cell[p])
            face.append(((x + u * w) / TEMPLATE_SIZE[0],
                         1 - (y + (1 - v) * h) / TEMPLATE_SIZE[1]))
        uvs.append(face)
    return uvs


def head_uvs(points, quads, sides):
    """Straight box projection, one unmirrored island per side, so the front
    of the head is a flat, undistorted canvas for the face texture."""
    x, y, z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    project = {"front": (x, z), "back": (-x, z), "left": (y, z),
               "right": (-y, z), "top": (x, y), "bottom": (x, -y)}
    flat = [[(points[i].dot(project[s][0]), points[i].dot(project[s][1]))
             for i in q] for q, s in zip(quads, sides)]
    boxes = {}
    for s in project:
        uv = [c for f, fs in zip(flat, sides) if fs == s for c in f]
        us, vs = [c[0] for c in uv], [c[1] for c in uv]
        boxes[s] = (min(us), min(vs), max(us) - min(us), max(vs) - min(vs))

    gap = 0.03 * max(boxes["front"][2:])
    offset, v0, width = {}, gap, 0.0
    for row in (("top", "bottom"), ("left", "right"), ("front", "back")):
        u0 = gap
        for s in row:
            offset[s] = (u0 - boxes[s][0], v0 - boxes[s][1])
            u0 += boxes[s][2] + gap
        width = max(width, u0)
        v0 += max(boxes[s][3] for s in row) + gap
    size = max(width, v0)
    return [[((u + offset[s][0]) / size, (v + offset[s][1]) / size)
             for u, v in f] for f, s in zip(flat, sides)]


# ------------------------------------------------------------------- objects
def make_object(name, part, collection, boxes=None):
    targets, quads, sides, index = build_surface(part)
    cage = fit_cage(targets, quads)
    if part.get("flat_base"):
        for q, side in zip(quads, sides):
            if side == "bottom":
                for i in q:
                    cage[i].z = 0.0
    pivot = to_world(*part["pivot"])

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p - pivot for p in cage], [], quads)
    mesh.polygons.foreach_set("use_smooth", [True] * len(quads))

    if boxes:
        uvs = clothing_uvs(cage, quads, sides, index, part["grid"], boxes,
                           part.get("hand"))
    else:
        uvs = head_uvs(cage, quads, sides)
    layer = mesh.uv_layers.new(name="UVMap")
    layer.data.foreach_set("uv", [c for f in uvs for uv in f for c in uv])
    mesh.validate()
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = pivot                     # object origin = joint
    collection.objects.link(obj)
    subsurf = obj.modifiers.new("Subdivision", "SUBSURF")
    # Clothing boxes must keep their exact edges; the head must stay an
    # undistorted front projection after subdivision.
    subsurf.uv_smooth = "PRESERVE_BOUNDARIES" if boxes else "SMOOTH_ALL"
    subsurf.levels = subsurf.render_levels = SUBDIV_LEVEL
    if obj.name != name:
        print(f"K6: '{name}' is already used in this file; created '{obj.name}'")
    return obj


def fresh_collection(name):
    """Empty collection called `name`, replacing one from an earlier run."""
    old = bpy.data.collections.get(name)
    if old:
        for obj in list(old.objects):
            data = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if isinstance(data, bpy.types.Mesh) and data.users == 0:
                bpy.data.meshes.remove(data)
        bpy.data.collections.remove(old)
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    return collection


# ------------------------------------------------------------------- bundles
# limb slot -> object name. Slots a bundle doesn't change reuse Kobbert's.
DEFAULT_LIMBS = {"head": "Head", "torso": "Torso",
                 "left_arm": "Arm_L", "right_arm": "Arm_R",
                 "left_leg": "Leg_L", "right_leg": "Leg_R"}
BUNDLES = {
    "kobbert": dict(name="Kobbert", released=True, default=True, limbs={}),
    "kobella": dict(name="Kobella", released=True, default=False,
                     limbs={"torso": "Torso_Female"}),
    "kobblete": dict(name="Kobblete", released=False, default=False,
                     limbs={"torso": "Torso_Athletic",
                            "left_arm": "Arm_L_Athletic",
                            "right_arm": "Arm_R_Athletic"}),
}


# Limb slots that bend: slot -> (upper piece, lower piece).
PIECES = {"left_arm": ("left_upper_arm", "left_forearm"),
          "right_arm": ("right_upper_arm", "right_forearm"),
          "left_leg": ("left_thigh", "left_shin"),
          "right_leg": ("right_thigh", "right_shin")}
SOURCES = {"Arm_L": ARM, "Arm_R": mirrored(ARM),
           "Arm_L_Athletic": ARM_ATHLETIC,
           "Arm_R_Athletic": mirrored(ARM_ATHLETIC),
           "Leg_L": LEG, "Leg_R": mirrored(LEG)}


def bend_frame(part):
    """Knee / elbow position relative to the limb's origin, the direction down
    the limb, and the hinge axis (sideways, towards +X)."""
    at, lean = part["bend"]
    joint = to_world(*at) - to_world(*part["pivot"])
    down = Vector((math.sin(radians(lean)), 0, -math.cos(radians(lean))))
    turn = Matrix.Rotation(radians(part.get("drop", 0)), 3, "Y")
    joint, down = turn @ joint, turn @ down
    joint = Vector([round(c, 5) for c in joint])         # as in bundles.json
    return joint, down, Vector((-down.z, 0, down.x))


class Piece:
    """Triangles with their own normals and UVs, collected into a mesh."""

    def __init__(self):
        self.index, self.points = {}, []
        self.faces, self.normals, self.uvs = [], [], []

    def add(self, *corners):                 # corner = key, point, normal, uv
        face = []
        for key, point, _, _ in corners:
            if key not in self.index:
                self.index[key] = len(self.points)
                self.points.append(point)
            face.append(self.index[key])
        if len(set(face)) == 3:
            self.faces.append(face)
            self.normals += [c[2].normalized() for c in corners]
            self.uvs += [tuple(c[3]) for c in corners]

    def make_object(self, name, origin):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([p - origin for p in self.points], [], self.faces)
        mesh.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        mesh.uv_layers.new(name="UVMap").data.foreach_set(
            "uv", [c for uv in self.uvs for c in uv])
        if hasattr(mesh, "use_auto_smooth"):             # before Blender 4.1
            mesh.use_auto_smooth = True
        mesh.normals_split_custom_set(self.normals)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def split_limb(obj, part, arc_steps):
    """Cut a finished limb in two at its knee / elbow.

    The outer surface is untouched: cut triangles only gain points along
    their edges, with interpolated normals and UVs. Out of sight inside the
    limb, the upper piece ends in a half barrel around the hinge. Bending
    swings the lower piece around that barrel, so no gap opens.
    """
    joint, down, hinge = bend_frame(part)
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    if hasattr(mesh, "calc_normals_split"):              # before Blender 4.1
        mesh.calc_normals_split()
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers[0].data
    side = [(v.co - joint).dot(down) for v in mesh.vertices]
    upper, lower, rim = Piece(), Piece(), []

    def cut(a, b):
        """Corner where the edge a-b crosses the joint."""
        if a[0] > b[0]:
            a, b = b, a
        t = side[a[0]] / (side[a[0]] - side[b[0]])
        return ((a[0], b[0]),) + tuple(a[n].lerp(b[n], t) for n in (1, 2, 3))

    for tri in mesh.loop_triangles:
        corners = [(v, mesh.vertices[v].co.copy(), mesh.loops[l].normal.copy(),
                    uv[l].uv.copy()) for v, l in zip(tri.vertices, tri.loops)]
        for piece, sign in ((upper, -1), (lower, 1)):
            shape, edge = [], []
            for a, b in zip(corners, corners[1:] + corners[:1]):
                a_in, b_in = side[a[0]] * sign > 0, side[b[0]] * sign > 0
                if a_in:
                    shape.append(a)
                if a_in != b_in:
                    shape.append(cut(a, b))
                    edge.append((a_in, shape[-1]))
            for n in range(1, len(shape) - 1):
                piece.add(shape[0], shape[n], shape[n + 1])
            if edge:                         # leaving corner, entering corner
                edge.sort(key=lambda e: not e[0])
                rim.append((piece, edge[0][1], edge[1][1]))

    across = [(c[1] - joint).dot(hinge) for _, a, b in rim for c in (a, b)]
    middle = (min(across) + max(across)) / 2
    heights = [(v.co - joint).dot(down) for v in mesh.vertices]
    vs = [c.uv.y for c in uv]
    v_per_unit = 0.75 * (max(vs) - min(vs)) / (max(heights) - min(heights)) / 1.4

    def barrel(corner, step, back):
        key, p, normal, tex = corner
        if step == 0:
            return corner
        x, y = (p - joint).dot(hinge), p.y
        if abs(y) < 1e-5:                    # on the hinge: doesn't move
            return corner
        out = 1 if back else -1
        angle = radians(93) * step / arc_steps
        c, s, inset = math.cos(angle), math.sin(angle), 0.997
        point = (joint + hinge * (middle + (x - middle) * inset)
                 + Vector((0, y * c * inset, 0)) + down * (abs(y) * s * inset))
        n_out, n_down = normal.y * out, normal.dot(down)
        turned = (hinge * normal.dot(hinge)
                  + Vector((0, out * (n_out * c - n_down * s), 0))
                  + down * (n_out * s + n_down * c))
        return ((key, step), point, turned,
                Vector((tex.x, tex.y - abs(y) * angle * v_per_unit)))

    for piece, a, b in rim:
        if piece is lower:                   # flat lid, hidden by the barrel;
            middle_normal = a[2] + b[2]      # shaded like the rim around it
            piece.add(b, a, ("lid", joint, middle_normal, a[3]))
            continue
        back = a[1].y + b[1].y > 0
        for n in range(arc_steps):
            a0, b0 = barrel(a, n, back), barrel(b, n, back)
            a1, b1 = barrel(a, n + 1, back), barrel(b, n + 1, back)
            piece.add(b0, a0, a1)
            piece.add(b0, a1, b1)
    return (upper.make_object("k6_upper", Vector()),
            lower.make_object("k6_lower", joint))


def export_bundles(folder):
    """Write every limb as .glb (origin at its joint, subdivision applied) in
    two detail levels, plus bundles.json describing them. Arms and legs are
    written as two pieces so they can bend.
    glTF axes: +Y up, character faces +Z, character's left is +X."""
    def gltf_axes(v):
        return [round(v.x, 5) + 0.0, round(v.z, 5) + 0.0, round(-v.y, 5) + 0.0]

    def write(obj, path):
        """Export one object and return its triangle count."""
        for other in bpy.context.view_layer.objects:
            other.select_set(other == obj)
        bpy.context.view_layer.objects.active = obj
        target = os.path.join(folder, *path.split("/"))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=target, export_format="GLB", use_selection=True,
            export_apply=True, export_yup=True,
            export_materials="NONE", export_animations=False)
        mesh = obj.evaluated_get(
            bpy.context.evaluated_depsgraph_get()).to_mesh()
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)

    os.makedirs(folder, exist_ok=True)
    torso = bpy.data.objects["Torso"].location
    parts, bundles, bends = {}, {}, {}
    for bundle_id, bundle in BUNDLES.items():
        own = DEFAULT_LIMBS if bundle["default"] else bundle["limbs"]
        for slot, object_name in own.items():
            obj = bpy.data.objects[object_name]
            home = obj.location.copy()
            obj.location = (0, 0, 0)
            for detail, level in (("high", 2), ("low", 1)):
                obj.modifiers["Subdivision"].levels = level
                bpy.context.view_layer.update()
                if slot in PIECES:
                    made = split_limb(obj, SOURCES[object_name],
                                      {1: 3, 2: 5}[level])
                    todo = list(zip(PIECES[slot], made))
                else:
                    made, todo = (), [(slot, obj)]
                for piece, piece_obj in todo:
                    entry = parts.setdefault(
                        f"{bundle_id}.{piece}",
                        {"slot": piece, "files": {}, "triangles": {}})
                    path = f"models/{detail}/{bundle_id}_{piece}.glb"
                    entry["files"][detail] = path
                    entry["triangles"][detail] = write(piece_obj, path)
                for temporary in made:
                    mesh = temporary.data
                    bpy.data.objects.remove(temporary, do_unlink=True)
                    bpy.data.meshes.remove(mesh)
            obj.modifiers["Subdivision"].levels = SUBDIV_LEVEL
            obj.location = home
        limbs = {}
        for slot in DEFAULT_LIMBS:
            for piece in PIECES.get(slot, (slot,)):
                limbs[piece] = f"{bundle_id if slot in own else 'kobbert'}.{piece}"
        bundles[bundle_id] = {
            "name": bundle["name"], "released": bundle["released"],
            "default": bundle["default"], "limbs": limbs}

    joints = {slot: gltf_axes(bpy.data.objects[n].location - torso)
              for slot, n in DEFAULT_LIMBS.items()}
    for slot, (upper, lower) in PIECES.items():
        joints[upper] = joints[slot]
        joint, _, hinge = bend_frame(SOURCES[DEFAULT_LIMBS[slot]])
        bends[lower] = {
            "parent": upper, "position": gltf_axes(joint),
            "hinge_axis": gltf_axes(hinge),
            "bend_direction": 1 if slot.endswith("leg") else -1}
    # Flat front of the head, where the face texture goes.
    bpy.context.view_layer.update()
    head = bpy.data.objects["Head"].evaluated_get(
        bpy.context.evaluated_depsgraph_get()).to_mesh()
    uv = head.uv_layers[0].data
    front = []
    for face in head.polygons:
        if face.normal.y < -0.8:
            front += [(uv[i].uv.x, 1 - uv[i].uv.y) for i in face.loop_indices]
    us, vs = [c[0] for c in front], [c[1] for c in front]
    face_uv = {"u_min": round(min(us), 4), "u_max": round(max(us), 4),
               "v_min": round(min(vs), 4), "v_max": round(max(vs), 4)}

    template = {"size": TEMPLATE_SIZE,
                "box_format": "x, y, width, height in pixels",
                "torso": TORSO_BOXES}
    for slot, pieces in PIECES.items():
        for name in (slot, *pieces):
            template[name] = (LEFT_LIMB_BOXES if slot.startswith("left")
                              else RIGHT_LIMB_BOXES)
    data = {
        "axes": "glTF: +Y up, character faces +Z, character's left is +X",
        "uv_origin": "top left, v down (glTF)",
        "torso_height_above_ground": round(torso.z, 5),
        "joints_relative_to_torso": joints,
        "joints_relative_to_parent": bends,
        "equip_slots": {slot: list(PIECES.get(slot, (slot,)))
                        for slot in DEFAULT_LIMBS},
        "face_area_uv": face_uv,
        "clothing_template": template,
        "bundles": bundles, "parts": parts}
    with open(os.path.join(folder, "bundles.json"), "w", encoding="utf8") as f:
        json.dump(data, f, indent=2)
    print(f"K6: exported {len(parts)} pieces to {folder}")


def main():
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")

    if BUILD_AVATAR:
        rig = fresh_collection(COLLECTION)
        make_object("Head", stretched(HEAD, HEAD_STRETCH), rig)
        make_object("Torso", TORSO, rig, TORSO_BOXES)
        make_object("Arm_L", ARM, rig, LEFT_LIMB_BOXES)
        make_object("Arm_R", mirrored(ARM), rig, RIGHT_LIMB_BOXES)
        make_object("Leg_L", LEG, rig, LEFT_LIMB_BOXES)
        make_object("Leg_R", mirrored(LEG), rig, RIGHT_LIMB_BOXES)
        print(f"K6: built {len(rig.objects)} parts in '{COLLECTION}'")

    if BUILD_PARTS:
        spare = fresh_collection(PARTS_COLLECTION)
        for place, name, part, boxes in (
                (1, "Torso_Female", TORSO_FEMALE, TORSO_BOXES),
                (2, "Torso_Athletic", TORSO_ATHLETIC, TORSO_BOXES),
                (2, "Arm_L_Athletic", ARM_ATHLETIC, LEFT_LIMB_BOXES),
                (2, "Arm_R_Athletic", mirrored(ARM_ATHLETIC), RIGHT_LIMB_BOXES)):
            make_object(name, part, spare, boxes).location.x += place * PARTS_X
        print(f"K6: built {len(spare.objects)} parts in '{PARTS_COLLECTION}'")

    if EXPORT_DIR:
        export_bundles(bpy.path.abspath(EXPORT_DIR))


if __name__ == "__main__":
    main()
