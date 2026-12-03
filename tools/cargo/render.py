"""Render the delivery diorama and lossless character frames using Blender and Pillow."""
import argparse
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'cargo'
camera_scene, render = (lambda base: (base['camera_scene'], base['render']))(
    runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
)
SIZE = (2160, 1512)
FRAME = 640


def model(archive, stem, temp):
    with ZipFile(archive) as source:
        suffix = '/' + stem + '.glb' if archive.name.startswith('kenney') else '/FBX/Robot.fbx'
        entry = next(name for name in source.namelist() if name.endswith(suffix))
        path = temp / archive.stem / Path(entry).name
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(source.read(entry))
        texture = Path(entry).parent.as_posix() + '/Textures/colormap.png'
        if texture in source.namelist():
            (path.parent / 'Textures').mkdir(exist_ok=True)
            (path.parent / 'Textures' / 'colormap.png').write_bytes(source.read(texture))
    return path


def place(path, center, size, turn=0):
    previous = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = set(bpy.context.scene.objects) - previous
    coords = [obj.matrix_world @ Vector(point)
              for obj in objects if obj.type == 'MESH' for point in obj.bound_box]
    lo = Vector(min(point[i] for point in coords) for i in range(3))
    hi = Vector(max(point[i] for point in coords) for i in range(3))
    group = bpy.data.objects.new(path.stem, None)
    bpy.context.collection.objects.link(group)
    origin = (lo + hi) / 2
    origin.z = lo.z
    for obj in objects:
        if obj.parent not in objects:
            obj.parent = group
            obj.location -= origin
    group.location = center
    group.rotation_euler.z = turn
    group.scale = (size,) * 3 if isinstance(size, (int, float)) else [
        requested / actual for requested, actual in zip(size, hi - lo)
    ]
    return group


def block(name, color, center, dimensions):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    obj.data.materials.append(mat)


def saved(image, name, **options):
    destination = OUT / (name + '.webp')
    temporary = OUT / ('.' + name + '.tmp')
    image.save(temporary, 'WEBP', method=4, **options)
    temporary.replace(destination)


def map_art(sources, temp):
    suburban = sources / 'kenney_cityKitSuburban.zip'
    roads = sources / 'kenney_city-kit-roads.zip'
    car = sources / 'kenney_car-kit.zip'
    box = sources / 'Cardboard Box Closed by Kenney - zv8NvYfT9B.glb'
    scene = camera_scene()
    scene.cycles.samples = 18
    block('Bay', (.063, .48, .57), (0, 0, -.33), (12.9, 7.85, .22))
    for x, width in ((-3.39, 5.51), (3.39, 5.51)):
        block('Island edge', (.15, .42, .24), (x, 0, -.16), (width, 7.35, .32))
        block('Grass', (.34, .71, .31), (x, 0, -.03), (width, 7.35, .10))
    # The same modular lanes connect the depot, short bridge and service crossing.
    for y in (-1.65, 1.38):
        for x in (-3.15, 3.15):
            block('Lane', (.085, .15, .19), (x, y, .032), (4.98, 1.10, .045))
        place(model(roads, 'road-bridge', temp), (0, y, .018), (1.52, 1.1, .29))
        for x in (-4.55, -3.15, -1.75, 1.75, 3.15, 4.55):
            block('Road paint', (.77, .91, .83), (x, y, .06), (.39, .045, .014))
    for x in (-4.85, 4.85):
        block('Lane', (.085, .15, .19), (x, -.12, .033), (1.1, 3.08, .047))
        for y in (-.8, .16, .91):
            block('Road paint', (.77, .91, .83), (x, y, .06), (.045, .30, .014))
    place(model(roads, 'road-straight', temp), (-4.85, -2.25, .02), (1.10, 1.1, .04))
    for name, x, y, scale in (
        ('house_type01', 1.95, -.13, 1.36), ('house_type02', 3.95, -.05, 1.35),
        ('house_type03', 3.16, -2.84, 1.26), ('house_type02', -3.94, 2.72, 1.67),
    ):
        place(model(suburban, name, temp), (x, y, .025), scale)
    for x, y, scale in ((-5.63, 2.96, 1.08), (-1.27, 2.68, 1.24), (-1.6, -.12, 1.0),
                         (1.01, 2.74, .95), (5.75, 2.79, 1.03), (5.75, -2.9, 1.04),
                         (1.18, -2.9, 1.13), (-2.38, -2.93, .82), (-5.74, -.18, .91)):
        place(model(suburban, 'tree_small', temp), (x, y, .025), scale)
    block('Depot pad', (.14, .46, .49), (-4.44, -2.93, .055), (2.68, 1.11, .13))
    place(model(car, 'delivery', temp), (-4.93, -2.96, .125), .64, 1.57)
    for x, y in ((-3.58, -2.89), (-3.36, -3.11), (-3.74, -3.19)):
        place(box, (x, y, .13), .47, .18)
    shot = render(scene, temp, 'town', *SIZE, (0, 0, .04), (2.7, -11, 14), 14.5)
    output = Image.new('RGBA', SIZE, '#A9E3EF')
    output.alpha_composite(shot)
    saved(output.convert('RGB'), 'town', quality=95)
    points = {
        'depot': (-4.5, -2.06, .10),
        'west': (-4.85, -1.42, .12), 'east': (4.85, -1.42, .12),
        'westService': (-4.85, 1.6, .12), 'eastService': (4.85, 1.6, .12),
        'bridgeWest': (-.72, -1.42, .12), 'bridgeEast': (.72, -1.42, .12),
        'birch': (1.72, -1.42, .12), 'maple': (4.02, -1.42, .12), 'olive': (3.0, -1.86, .12),
        'oliveLane': (3.0, -1.42, .12),
    }
    projected = {}
    for name, position in points.items():
        uv = world_to_camera_view(scene, scene.camera, Vector(position))
        projected[name] = [round(uv.x * 100, 2), round((1 - uv.y) * 100, 2)]
    (OUT / 'map.json').write_text(json.dumps(projected, indent=2) + '\n', encoding='utf-8')
    scene = camera_scene()
    place(box, (0, 0, 0), 2.2, .1)
    saved(render(scene, temp, 'parcel', 520, 520, (0, 0, .54), (4, -8, 7), 1.8), 'parcel', lossless=True)


def robot_art(sources, temp):
    scene = camera_scene()
    scene.cycles.samples = 15
    scene.view_settings.view_transform = 'Standard'
    archive = next(sources.glob('Animated Robot - Oct*.zip'))
    bpy.ops.import_scene.fbx(filepath=str(model(archive, 'Robot', temp)), use_image_search=False)
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    palette = {'Head': ((.11, .64, .60), (.029, .16, .21), (.86, 1, .91)),
               'Torso': ((.11, .58, .54), (.10, .27, .32), (.97, .60, .14))}
    for obj in scene.objects:
        if obj.type != 'MESH':
            continue
        colors = palette.get(obj.name, ((.09, .35, .40), (.15, .68, .64), (.97, .63, .13)))
        for index, material in enumerate(tuple(obj.data.materials)):
            if material:
                material = material.copy()
                obj.data.materials[index] = material
                color = colors[index % len(colors)]
                shader = material.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Base Color'].default_value = (*color, 1)
                shader.inputs['Roughness'].default_value = .36
                shader.inputs['Alpha'].default_value = 1
    actions = {action.name.split('|')[-1]: action for action in bpy.data.actions}
    camera_offset = (-2.4, -9, 3.1)
    target = (0, 0, 2.21)
    for action, frames, name in (
        ('Robot_Idle', (10,), 'robot'),
        ('Robot_Walking', (1, 4, 7, 10, 13, 16, 19, 22), 'walk'),
        ('Robot_ThumbsUp', (2, 6, 11, 15, 19, 23, 28, 34), 'cheer'),
    ):
        rig.animation_data.action = actions[action]
        sheet = Image.new('RGBA', (FRAME * min(4, len(frames)), FRAME * (1 if len(frames) == 1 else 2)))
        for index, frame in enumerate(frames):
            scene.frame_set(frame)
            image = render(scene, temp, name, FRAME, FRAME, target, camera_offset, 5.7)
            alpha = image.getchannel('A')
            assert alpha.getbbox() and alpha.histogram()[255] > 5_000, (name, frame)
            sheet.paste(image, (index % 4 * FRAME, index // 4 * FRAME))
        saved(sheet, name, lossless=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sources', type=Path, required=True)
    parser.add_argument('--only', choices=('map', 'robot'))
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as directory:
        temp = Path(directory)
        if args.only != 'robot':
            map_art(args.sources, temp)
        if args.only != 'map':
            robot_art(args.sources, temp)