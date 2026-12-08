"""Render the supplied Lanpota and Goth Scarecrow models for the lesson previews."""
import argparse
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'lesson-mascots'
helpers = runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
SIZE = 432
COUNT = 8


def bounds(meshes):
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for mesh in meshes:
        evaluated = mesh.evaluated_get(graph)
        points.extend(evaluated.matrix_world @ vertex.co for vertex in evaluated.data.vertices)
    return [Vector(tuple(fn(point[i] for point in points) for i in range(3))) for fn in (min, max)]


def material(name, color):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    return mat


def goth_materials(head, meshes):
    velvet = material('Plum velvet', (.12, .058, .23))
    violet = material('Violet', (.30, .13, .48))
    skin = material('Warm porcelain', (.73, .44, .33))
    gold = material('Burnished gold', (.89, .49, .09))
    for obj in meshes:
        name = obj.name.lower()
        if obj == head:
            for i, mat in enumerate((skin, velvet, gold)):
                obj.data.materials[i] = mat
            # These surfaces relied on a missing alpha texture to reveal the face.
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='DESELECT')
            for i in (1, 2):
                obj.active_material_index = i
                bpy.ops.object.material_slot_select()
            bpy.ops.mesh.delete(type='FACE')
            bpy.ops.object.mode_set(mode='OBJECT')
            continue
        elif name.endswith('hand') or name.startswith(('neck', 'left  thigh', 'right  thigh')):
            obj.data.materials[0] = skin
        elif 'torso' in name or 'pelvis' in name:
            obj.data.materials[0] = violet
        else:
            obj.data.materials[0] = velvet


def attach_face(head):
    # Rebuild the texture-dependent accessories around the original animated head.
    vertices = {i for poly in head.data.polygons if poly.material_index == 0 for i in poly.vertices}
    points = [head.matrix_world @ head.data.vertices[i].co for i in vertices]
    lo, hi = (Vector(tuple(fn(point[i] for point in points) for i in range(3))) for fn in (min, max))
    x, y, z = (lo + hi) / 2
    hat = material('Soft purple felt', (.24, .082, .40))
    stripe = material('Honey hatband', (.82, .38, .075))
    hair = material('Dark navy hair', (.038, .021, .061))
    ink = material('Face ink', (.026, .011, .027))
    blush = material('Lip color', (.42, .082, .11))

    def attach(mat, scale=None):
        obj = bpy.context.object
        if scale:
            obj.scale = scale
        bpy.context.view_layer.update()
        matrix = obj.matrix_world.copy()
        obj.data.materials.append(mat)
        obj.parent = head
        obj.matrix_world = matrix

    def sphere(location, scale, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=location)
        attach(mat, scale)

    def cone(location, bottom, top, depth, mat):
        bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=bottom, radius2=top, depth=depth, location=location)
        attach(mat)

    sphere((x, y + .07, z + .02), (.29, .22, .34), hair)
    for side in (-1, 1):
        sphere((x + side * .235, y, z - .115), (.101, .13, .30), hair)
    cone((x, y, hi.z - .018), .56, .52, .07, hat)
    cone((x, y, hi.z + .36), .34, .015, .72, hat)
    cone((x, y, hi.z + .065), .34, .304, .10, stripe)
    for side in (-1, 1):
        sphere((x + side * .105, lo.y + .023, z + .065), (.035, .024, .058), ink)
    sphere((x, lo.y + .03, z - .089), (.055, .022, .022), blush)


def bake(path, kind, temp, preview):
    scene = helpers['camera_scene']()
    scene.cycles.samples = 10
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    if kind == 'lanpota':
        bpy.ops.import_scene.gltf(filepath=str(path))
        bpy.data.objects['Icosphere'].hide_render = True
        frames = [round(i * 62 / (COUNT - 1)) for i in range(COUNT)]
    else:
        bpy.ops.import_scene.fbx(filepath=str(path))
        hands = [o for o in scene.objects if o.type == 'MESH' and o.name.lower().endswith('hand')]
        def lift(frame):
            scene.frame_set(frame)
            return max(hand.matrix_world.translation.z for hand in hands)
        peak = max(range(1, 361, 3), key=lift)
        frames = [max(1, min(361, round(peak - 16 + i * 32 / (COUNT - 1)))) for i in range(COUNT)]
    meshes = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render]
    scene.frame_set(frames[0])
    if kind == 'goth':
        head = bpy.data.objects['Head.001']
        goth_materials(head, meshes)
        attach_face(head)
        meshes = [obj for obj in scene.objects if obj.type == 'MESH' and not obj.hide_render]
    limits = []
    for frame in frames:
        scene.frame_set(frame)
        limits.append(bounds(meshes))
    lo = Vector(tuple(min(pair[0][i] for pair in limits) for i in range(3)))
    hi = Vector(tuple(max(pair[1][i] for pair in limits) for i in range(3)))
    scale = max(hi.z - lo.z, hi.x - lo.x) * 1.19
    target = (lo + hi) / 2
    sheet = Image.new('RGBA', (SIZE * 4, SIZE * 2))
    for index, frame in enumerate(frames):
        if preview and index not in (0, 4):
            continue
        scene.frame_set(frame)
        art = helpers['render'](scene, temp, kind, SIZE, SIZE, target, (2.8, -9, .45) if kind == 'lanpota' else (.65, -9, .23), scale)
        assert art.getbbox(), (kind, frame)
        if preview:
            art.save(preview / f'{kind}-{index}.png')
        sheet.paste(art, (index % 4 * SIZE, index // 4 * SIZE))
    if not preview:
        sheet.save(OUT / (kind + '.webp'), 'WEBP', quality=94, method=4)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', type=Path)
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    if args.preview:
        args.preview.mkdir(parents=True, exist_ok=True)
    else:
        OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as folder:
        for kind, name in [('lanpota', 'model.glb'), ('goth', 'Witch.fbx')]:
            bake(args.downloads / name, kind, Path(folder), args.preview)

