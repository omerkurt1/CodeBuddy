"""Render the five supplied CC0 archives into room and railway game art."""
import argparse
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
room = runpy.run_path(str(ROOT / 'tools' / 'greenhouse' / 'render.py'))
load, place, standard_scene = (room[name] for name in ('load', 'place', 'standard_scene'))
render = room['render']
SIZE = (1440, 900)


def model(directory, filename, name, center, dimensions, angle=0):
    path = next(directory.rglob(filename))
    if path.suffix == '.gltf':
        previous = set(bpy.context.scene.objects)
        bpy.ops.import_scene.gltf(filepath=str(path))
        objects = set(bpy.context.scene.objects) - previous
    else:
        objects = load(path)
    return place(objects, name, center, dimensions, angle)


def block(name, center, dimensions, color):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name, obj.dimensions = name, dimensions
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    obj.data.materials.append(mat)
    return obj


def bake(downloads, temp, output):
    archives = {
        'home': 'Blends-20261201T084857Z-1-001.zip',
        'furniture': 'KayKit_Furniture_Bits_1.0_FREE.zip',
        'obstacles': 'KayKit_Platformer_Pack_1.0_FREE.zip',
        'train': 'kenney_train-kit.zip',
        'actor': 'kenney_platformer-kit.zip',
    }
    sources = {}
    for name, filename in archives.items():
        sources[name] = temp / name
        with ZipFile(downloads / filename) as pack:
            pack.extractall(sources[name])

    def save(scene, name, size, target, offset, scale, lossless=False):
        image = render(scene, temp, name, *size, target, offset, scale)
        image.save(output / (name + '.webp'), lossless=lossless, quality=91, method=4)

    room_view = (4, -8, 5)
    scene = standard_scene(12)
    block('Floor', (0, 0, -.15), (8.2, 5.7, .3), (.35, .59, .64))
    block('Back wall', (0, 2.7, 1.55), (8.2, .22, 3.1), (.56, .59, .85))
    block('Side wall', (-4, 0, 1.55), (.22, 5.5, 3.1), (.45, .49, .78))
    block('Skirting', (0, 2.53, .08), (8, .18, .16), (.73, .82, .97))
    model(sources['home'], 'Curtains_Double.blend', 'Curtains', (-1.65, 2.39, 1.24), (2.35, .17, 1.58))
    model(sources['home'], 'Houseplant_2.blend', 'Plant', (-3.04, .65, 0), (.69, .69, 1.28))
    save(scene, 'room', SIZE, (0, 0, 1.1), room_view, 11.4)
    anchors = []
    for x in (-2.35, 0, 2.35):
        point = world_to_camera_view(scene, scene.camera, Vector((x, -.95, 0)))
        anchors.append([round(point.x * 100, 3), round((1 - point.y) * 100, 3)])
    (output / 'room-slots.json').write_text(json.dumps(anchors), encoding='utf-8')
    for name, file, dimensions in [
        ('chair', 'armchair_pillows.gltf', (1.65, 1.45, 1.65)),
        ('lamp', 'lamp_standing.gltf', (.79, .79, 2.12)),
        ('books', 'cabinet_medium_decorated.gltf', (1.6, .74, 1.62)),
    ]:
        scene = standard_scene(12)
        model(sources['furniture'], file, name, (0, 0, 0), dimensions)
        save(scene, name, (640, 640), (0, 0, 1), room_view, 3, True)

    scene = standard_scene(12)
    block('Rail yard', (0, 11, -.16), (13, 34, .3), (.16, .23, .36))
    block('Left platform', (-5.75, 11, -.01), (2.7, 34, .35), (.24, .36, .54))
    block('Right platform', (5.75, 11, -.01), (2.7, 34, .35), (.24, .36, .54))
    for y in range(-4, 26, 2):
        for x in (-3, 0, 3):
            block('Rail bed', (x, y, .015), (2.5, 2, .05), (.21, .29, .42))
            model(sources['train'], 'railroad-straight.glb', 'Track', (x, y, .048), (1.87, 2.01, .11))
        if y % 6 == 0:
            for x in (-5, 5):
                block('Platform canopy', (x, y, 2.85), (2.7, 3.7, .17), (.16, .41, .62))
                block('Platform column', (x, y, 1.43), (.19, .27, 2.86), (.44, .53, .68))
    camera = scene.camera
    camera.data.type = 'PERSP'
    camera.data.lens = 29
    save(scene, 'rails', SIZE, (0, 10, .35), (0, -19, 4), 12)
    for name, source, file, dims, angle in [
        ('train', 'train', 'train-electric-city-a.glb', (2.1, 3.5, 2.4), 0),
        ('barrier', 'obstacles', 'barrier_2x1x1_blue.gltf', (2, .6, .88), 0),
        ('star', 'obstacles', 'star_blue.gltf', (.85, .25, .85), 0),
    ]:
        scene = standard_scene(12)
        model(sources[source], file, name, (0, 0, 0), dims, angle)
        save(scene, name, (640, 640), (0, 0, 1), (0, -11, 3), 3.7, True)

    scene = standard_scene(12)
    previous = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(next(sources['actor'].rglob('character-oobi.glb'))))
    objects = set(bpy.context.scene.objects) - previous
    character = place(objects, 'Runner', (0, 0, 0), (1.1, .75, 1.65), 180)
    rig = next(obj for obj in objects if obj.type == 'ARMATURE')
    animation = rig.animation_data
    tracks = list(animation.nla_tracks)
    print('Character clips:', [track.name for track in tracks], flush=True)
    for track in tracks:
        track.mute = True
    for pose, keyword, count in [('run', 'sprint', 8), ('jump', 'jump', 4)]:
        action = next((act for act in bpy.data.actions if keyword in act.name.lower()), None)
        if action is None:
            raise ValueError(f'Missing animation: {keyword}')
        animation.action = action
        start, end = action.frame_range
        for index in range(count):
            scene.frame_set(round(start + (end - start) * index / count))
            save(scene, f'{pose}-{index}', (640, 640), (0, 0, 1.13), (.3, -10, 2.4), 1.65, True)
    animation.action = next(act for act in bpy.data.actions if 'idle' in act.name.lower())
    character.rotation_euler.z = 0
    scene.frame_set(1)
    save(scene, 'runner', (640, 640), (0, 0, 1.13), (.3, -10, 2.4), 1.65, True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', type=Path)
    args = parser.parse_args()
    output = ROOT / 'assets' / 'playground'
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as directory:
        bake(args.downloads, Path(directory), output)
