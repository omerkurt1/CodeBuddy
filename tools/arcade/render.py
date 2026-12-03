"""Bake the supplied sport and cave models into small web and native textures."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import runpy
import subprocess
import sys

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'arcade'
helpers = runpy.run_path(str(ROOT / 'tools' / 'greenhouse' / 'render.py'))
load, bounds, place, scene_setup, render = (
    helpers[name] for name in ('load', 'bounds', 'place', 'standard_scene', 'render')
)


def save(scene, temp, name, size, target, camera, scale):
    image = render(scene, temp, name, size, size, target, camera, scale)
    image.save(OUT / (name + '.webp'), 'WEBP', quality=94, method=4)


def bake(downloads, temp):
    for archive, folder in (
        ('dartboard_4k.blend.zip', 'dart'),
        ('kenney_modular-cave-kit_1.0.zip', 'cave'),
        ('kenney_pirate-kit.zip', 'pirate'),
    ):
        with ZipFile(downloads / archive) as source:
            source.extractall(temp / folder)

    subprocess.run(['tar', '-xf', str(downloads / 'Free Low Poly Gold.7z'), '-C', str(temp)], check=True)

    scene = scene_setup(12)
    dart = load(temp / 'dart' / 'dartboard_4k.blend')
    for image in bpy.data.images:
        if image.name.startswith('dartboard_diff'):
            image.filepath = str(temp / 'dart' / 'textures' / 'dartboard_diff_4k.jpg')
            image.reload()
    lo, hi = bounds(dart)
    center = (lo + hi) / 2
    save(scene, temp, 'dartboard', 900, center, (0, -2, 0), (hi.x - lo.x) * 1.025)

    scene = scene_setup(12)
    hoop = load(next(downloads.glob('*i3LLacyQP4.glb')))
    for obj in hoop:
        if obj.name == 'Sphere':
            bpy.data.objects.remove(obj, do_unlink=True)
    net = bpy.data.objects['net']
    ring = bpy.data.objects['ring']
    # Preserve the net in world space while putting the ring horizontal.
    net_matrix = net.matrix_world.copy()
    ring.rotation_euler.rotate(Euler((1.570796, 0, 0)))
    bpy.context.view_layer.update()
    net.matrix_world = net_matrix
    bpy.context.view_layer.update()
    target = ring.matrix_world.translation.copy()
    target.z -= .25
    save(scene, temp, 'hoop', 640, target, (0, -8, 3.3), 1.78)

    scene = scene_setup(12)
    ball = load(downloads / 'basketball.glb')
    lo, hi = bounds(ball)
    save(scene, temp, 'basketball', 448, (lo + hi) / 2, (2, -7, 3), max(hi - lo) * 1.08)

    for name, source, color in [
        ('gold', temp / 'Gold-02.obj', (1.0, .51, .025)),
        ('cave', next((temp / 'cave').rglob('gate-rock.glb')), None),
        ('rock', next((temp / 'pirate').rglob('rocks-b.glb')), None),
        ('chest', next((temp / 'pirate').rglob('chest.glb')), None),
    ]:
        scene = scene_setup(12)
        if source.suffix == '.obj':
            bpy.ops.wm.obj_import(filepath=str(source))
            objects = set(bpy.context.selected_objects)
        else:
            objects = load(source)
        if color:
            gold = bpy.data.materials.new('Warm gold')
            gold.diffuse_color = (*color, 1)
            for obj in objects:
                if obj.type == 'MESH':
                    obj.data.materials.clear()
                    obj.data.materials.append(gold)
        lo, hi = bounds(objects)
        dimensions = hi - lo
        place(objects, name, (0, 0, 0), dimensions / max(dimensions), 18)
        lo, hi = bounds(objects)
        save(scene, temp, name, 500, (lo + hi) / 2, (2, -8, 4), 1.34)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        bake(Path(sys.argv[1]), Path(temp))
