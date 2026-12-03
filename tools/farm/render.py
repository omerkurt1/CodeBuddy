"""Bake the farm diorama and the animal animation sheets from the supplied models."""
import argparse
import json
from math import ceil, floor, radians
from pathlib import Path
from random import Random
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'farm'
base = runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
camera_scene, render = (base[name] for name in ('camera_scene', 'render'))
W, H, FRAMES, COLS = 1200, 750, 11, 4
SKY = '#b9e4f1'


def save(image, output, name):
    temporary = output / f'.{name}.tmp'
    image.save(temporary, 'WEBP', quality=91, method=6)
    temporary.replace(output / f'{name}.webp')


def import_model(archive, suffix, temp, duck=False):
    with ZipFile(archive) as source:
        member = next(name for name in source.namelist() if name.endswith('/' + suffix) or name == suffix)
        path = temp / Path(member).name
        path.write_bytes(source.read(member))
    previous = set(bpy.context.scene.objects)
    actions = set(bpy.data.actions)
    if duck:
        with bpy.data.libraries.load(str(path), link=False) as (source, result):
            result.objects = source.objects
        for obj in result.objects:
            if obj and (obj.type in ('ARMATURE', 'EMPTY') or obj.name == 'Entities_duck_body'):
                bpy.context.scene.collection.objects.link(obj)
    else:
        bpy.ops.import_scene.fbx(filepath=str(path))
    return set(bpy.context.scene.objects) - previous, set(bpy.data.actions) - actions


def points(objects):
    graph = bpy.context.evaluated_depsgraph_get()
    for obj in objects:
        if obj.type == 'MESH':
            evaluated = obj.evaluated_get(graph)
            yield from (evaluated.matrix_world @ Vector(v) for v in evaluated.bound_box)


def place(objects, x, y, height, rotation=0):
    bpy.context.view_layer.update()
    xyz = list(points(objects))
    lo = [min(v[i] for v in xyz) for i in range(3)]
    hi = [max(v[i] for v in xyz) for i in range(3)]
    center = Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]))
    transform = (Matrix.Translation((x, y, .025)) @ Matrix.Rotation(radians(rotation), 4, 'Z')
                 @ Matrix.Scale(height / (hi[2] - lo[2]), 4) @ Matrix.Translation(-center))
    group = bpy.data.objects.new('Farm placement', None)
    bpy.context.scene.collection.objects.link(group)
    for obj in objects:
        if obj.parent not in objects:
            source = obj.matrix_world.copy()
            obj.parent = group
            obj.matrix_parent_inverse = Matrix.Identity(4)
            obj.matrix_basis = source
    group.matrix_world = transform
    objects.add(group)
    bpy.context.view_layer.update()


def solid(name, shape, pos, dim, rgb):
    if shape == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.5, depth=1, location=pos)
    obj = bpy.context.object
    obj.name, obj.dimensions = name, dim
    if name not in bpy.data.materials:
        material = bpy.data.materials.new(name)
        material.diffuse_color = (*rgb, 1)
    obj.data.materials.append(bpy.data.materials[name])
    return obj


def opaque(objects):
    for obj in objects:
        if obj.type != 'MESH':
            continue
        for mat in obj.data.materials:
            alpha = mat.node_tree.nodes['Principled BSDF'].inputs['Alpha']
            for link in list(alpha.links):
                mat.node_tree.links.remove(link)
            alpha.default_value = 1


def stage(scene, buildings, cubes, temp):
    solid('Earth', 'box', (0, 0, -.46), (11.7, 7.9, .82), (.32, .135, .069))
    solid('Meadow', 'box', (0, 0, -.064), (11.7, 7.9, .13), (.22, .50, .105))
    solid('Main path', 'box', (-.9, -.13, .012), (1.22, 7.62, .031), (.66, .40, .18))
    solid('Barn lane', 'box', (-.03, .85, .016), (7.45, .89, .031), (.68, .43, .22))
    solid('Pond bank', 'round', (3.54, -1.74, .03), (3.22, 2.65, .065), (.31, .46, .15))
    solid('Pond', 'round', (3.54, -1.74, .066), (2.94, 2.39, .045), (.04, .44, .70))
    solid('Water shine', 'round', (3.88, -1.38, .099), (.62, .09, .012), (.42, .75, .82))
    solid('Water shine', 'round', (3.95, -1.59, .099), (.34, .065, .012), (.42, .75, .82))
    for x, y in ((-3.6, -1.36), (1.0, -.83), (-.28, -.63)):
        solid('Wooden trough', 'box', (x, y, .13), (.52, .24, .23), (.32, .13, .042))
        solid('Feed', 'box', (x, y, .25), (.41, .16, .025), (.85, .59, .12))
    for suffix, x, y, height in (
        ('Barn.fbx', 1.25, 2.27, 2.47), ('ChickenCoop.fbx', -3.64, 1.35, 1.34),
        ('Windmill.fbx', 4.25, 2.28, 2.14), ('Fence.fbx', -.20, .13, .50),
        ('Fence.fbx', 1.34, .13, .50), ('Well.fbx', -2.09, 2.87, .95),
    ):
        objects = import_model(buildings, 'FBX/' + suffix, temp)[0]
        opaque(objects)
        place(objects, x, y, height)
    for x, y, height in ((-4.85, 2.9, 2.02), (-5.1, .72, 1.24), (2.8, 3.22, 1.45), (5, .14, 1.42)):
        place(import_model(cubes, 'Tree/Tree_1.fbx', temp)[0], x, y, height)
    rng = Random(39)
    for _ in range(43):
        x, y = rng.uniform(-5.55, 5.55), rng.uniform(-3.6, 3.63)
        if -1.62 < x < -.25 or abs(y - .85) < .52 or (x > 1.85 and y < -.32):
            continue
        color = (.93, .62, .15) if rng.randrange(2) else (.95, .86, .68)
        solid('Gold bloom' if color[1] < .8 else 'Pale bloom', 'box', (x, y, .045), (.066, .066, .067), color)
    scene.cycles.samples = 16
    raw = render(scene, temp, 'yard', W, H, (0, .05, .46), (2.25, -11.1, 10), 14.7)
    image = Image.new('RGBA', (W, H), SKY)
    image.alpha_composite(raw)
    save(image.convert('RGB'), OUT, 'yard')
    return image


def actor(scene, archive, suffix, name, pos, movement, temp):
    objs, actions = import_model(archive, suffix, temp, name == 'duck')
    if name == 'cow':
        opaque(objs)
    rig = next(o for o in objs if o.type == 'ARMATURE')
    animation = rig.animation_data_create()
    for track in animation.nla_tracks:
        track.mute = True
    action = next((a for a in actions if a.name.split('|')[-1].startswith(movement)), None)
    if action is None:
        raise ValueError(f'{name}: missing {movement} animation in {[a.name for a in actions]}')
    animation.action = action
    start, end = action.frame_range
    scene.frame_set(round(start))
    place(objs, *pos)
    frames = [start + (end - start) * i / FRAMES for i in range(FRAMES)]
    uv = []
    for frame in frames:
        scene.frame_set(round(frame))
        uv.extend(world_to_camera_view(scene, scene.camera, v) for v in points(objs))
    # Round the crop to multiples of 4 so normalized Blender borders map to exact pixels.
    left = max(0, floor((min(p.x for p in uv) * W - 9) / 4) * 4)
    right = min(W, ceil((max(p.x for p in uv) * W + 9) / 4) * 4)
    bottom = max(0, floor((min(p.y for p in uv) * H - 9) / 4) * 4)
    top = min(H, ceil((max(p.y for p in uv) * H + 9) / 4) * 4)
    width, height = right - left, top - bottom
    render_settings = scene.render
    render_settings.use_border = render_settings.use_crop_to_border = True
    render_settings.border_min_x, render_settings.border_max_x = (left + .05) / W, (right + .05) / W
    render_settings.border_min_y, render_settings.border_max_y = (bottom + .05) / H, (top + .05) / H
    render_settings.filepath = str(temp / 'animal.png')
    sheet = Image.new('RGBA', (width * COLS, height * ceil(FRAMES / COLS)))
    for i, frame in enumerate(frames):
        scene.frame_set(round(frame))
        bpy.ops.render.render(write_still=True)
        with Image.open(render_settings.filepath) as saved:
            art = saved.copy()
        assert art.size == (width, height) and art.getbbox(), (name, art.size, width, height)
        x1, _, x2, y2 = art.getbbox()
        shadow_mask = Image.new('L', art.size)
        ImageDraw.Draw(shadow_mask).ellipse((x1, y2 - 7, x2, y2 + 5), fill=88)
        shadow = Image.new('RGBA', art.size, (40, 47, 19))
        shadow.putalpha(shadow_mask.filter(ImageFilter.GaussianBlur(4)))
        shadow.alpha_composite(art)
        art = shadow
        sheet.paste(art, (i % COLS * width, i // COLS * height))
        if not i:
            still = art
    save(sheet, OUT, name)
    for obj in objs:
        bpy.data.objects.remove(obj, do_unlink=True)
    for clip in actions:
        bpy.data.actions.remove(clip, do_unlink=True)
    return [round(100 * v, 5) for v in (left / W, (H - top) / H, width / W, height / H)], still, (left, H - top)


def main(sources):
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    cubes = sources / 'Cube World Kit-zip.zip'
    buildings = next(sources.glob('Farm Buildings - Sept 2018-*.zip'))
    cattle = next(sources.glob('Farm Animals Animated*Quaternius.zip'))
    ducks = sources / 'lowpoly-duck-animated.zip'
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='codebuddy-farm-') as folder:
        temp = Path(folder)
        scene = camera_scene()
        scene.render.threads_mode = 'FIXED'
        scene.render.threads = 6
        cover = stage(scene, buildings, cubes, temp)
        for obj in scene.objects:
            if obj.type == 'MESH':
                obj.hide_render = True
        scene.cycles.samples = 10
        layout = {}
        for archive, suffix, name, pos, move in (
            (cubes, 'Chicken/Chicken.fbx', 'hen', (-3.77, -.72, .89, 28), 'Att'),
            (cubes, 'Chick/Chick.fbx', 'chick', (-2.81, -1.17, .55, -19), 'Run'),
            (cubes, 'Sheep/Sheep.fbx', 'sheep', (-.19, -1.77, 1.01, 34), 'Wal'),
            (cattle, 'FBX/Cow.fbx', 'cow', (1.28, -.91, 1.33, 41), 'WalkSlow'),
            (ducks, 'source/bottle.blend', 'duck', (3.23, -2.47, .71, 22), 'walkcycle'),
        ):
            layout[name], still, pixel = actor(scene, archive, suffix, name, pos, move, temp)
            cover.alpha_composite(still, pixel)
        save(cover.resize((600, 375), Image.Resampling.LANCZOS).convert('RGB'), OUT, 'cover')
        temporary = OUT / '.layout.tmp'
        temporary.write_text(json.dumps(layout, indent=2) + '\n', encoding='utf-8')
        temporary.replace(OUT / 'layout.json')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, default=Path.home() / 'Downloads')
    main(parser.parse_args().sources)
