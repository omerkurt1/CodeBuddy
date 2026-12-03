"""Bake Sera Nöbeti from the original CC0 greenhouse, crop and prop models."""
import argparse
import json
from math import radians
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'greenhouse'
helper = runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
camera_scene, render = helper['camera_scene'], helper['render']
SIZE = 1920, 1152
FRAME = 640
VIEW = (0, -11, 6)
WORLD_WIDTH = 10.0
WORLD_VIEW = (2.65, -11, 7.0)
CROP_WIDTH = 2.75
POTS = (-2.48, -.12, 2.24)
SOIL_Y = -.73
SOIL_Z = .95
CROP_SETUP = (
    ('tomato', 'Tomato', (1.28, 1.36, 1.66)),
    ('lettuce', 'Lettuce', (1.58, 1.46, .87)),
    ('flower', 'Flower', (.96, .85, 1.55)),
)


def save(image, name, **options):
    target = OUT / (name + '.webp')
    temporary = OUT / (name + '.tmp')
    image.save(temporary, 'WEBP', method=4, **options)
    temporary.replace(target)


def load(path):
    previous = set(bpy.context.scene.objects)
    if path.suffix == '.glb':
        bpy.ops.import_scene.gltf(filepath=str(path))
    else:
        with bpy.data.libraries.load(str(path), link=False) as (source, target):
            target.objects = source.objects
        for obj in target.objects:
            if obj and obj.type == 'MESH':
                bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    return set(bpy.context.scene.objects) - previous


def bounds(objects):
    coords = [obj.matrix_world @ Vector(co)
              for obj in objects if obj.type == 'MESH' for co in obj.bound_box]
    return (Vector(min(co[i] for co in coords) for i in range(3)),
            Vector(max(co[i] for co in coords) for i in range(3)))


def place(objects, name, center, dimensions, angle=0):
    lo, hi = bounds(objects)
    origin = (lo + hi) / 2
    origin.z = lo.z
    group = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(group)
    for obj in objects:
        if obj.parent not in objects:
            matrix = obj.matrix_world.copy()
            matrix.translation -= origin
            obj.parent = group
            obj.matrix_basis = matrix
    group.location = center
    group.rotation_euler.z = radians(angle)
    group.scale = tuple(wanted / max(.001, actual) for wanted, actual in zip(dimensions, hi - lo))
    bpy.context.view_layer.update()
    return group


def standard_scene(samples):
    scene = camera_scene()
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    scene.cycles.samples = samples
    scene.view_settings.view_transform = 'AgX'
    return scene


def material(name, rgb):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    return mat


def block(name, rgb, center, scale, rounded=.07):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name, obj.dimensions = name, scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material(name, rgb))
    if rounded:
        bevel = obj.modifiers.new('Rounded edges', 'BEVEL')
        bevel.width, bevel.segments = rounded, 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def update_crop_colors(objects):
    for obj in objects:
        for mat in obj.data.materials:
            color = tuple(mat.diffuse_color[:3])
            if 'Cyan' in mat.name:
                color = (.63, .16, .37)
            elif 'Red' in mat.name:
                color = (.70, .073, .038)
            elif 'Green' in mat.name:
                color = (.12 + color[0] * .22, .27 + color[1] * .51, .07 + color[2] * .31)
            mat.diffuse_color = (*color, 1)
            if mat.use_nodes:
                shader = mat.node_tree.nodes.get('Principled BSDF')
                if shader and not shader.inputs['Base Color'].is_linked:
                    shader.inputs['Base Color'].default_value = (*color, 1)


def crops(sources, temp):
    archive = next(sources.glob('Blends-*.zip'))
    with ZipFile(archive) as zip_file:
        for name, model, mature in CROP_SETUP:
            for stage, height in enumerate((.32, .53, .77, 1), 1):
                source = temp / (model + '_' + str(stage) + '.blend')
                source.write_bytes(zip_file.read('Blends/' + source.name))
                scene = standard_scene(10)
                objects = load(source)
                for obj in objects:
                    obj.hide_render = False
                update_crop_colors(objects)
                # Keep the sprout readable while preserving the silhouette of each source mesh.
                dimensions = tuple(value * height for value in mature)
                place(objects, name, (0, 0, 0), dimensions, 12 if name == 'tomato' else -14)
                image = render(scene, temp, name, FRAME, FRAME, (0, 0, .87), VIEW, CROP_WIDTH)
                assert image.getchannel('A').getbbox()
                save(image, name + '-' + str(stage), lossless=True)


def stage(sources, temp, greenhouse):
    scene = standard_scene(15)
    block('Earth slab', (.11, .30, .24), (0, .40, -.40), (8.8, 5.42, .56), .16)
    block('Mint floor', (.29, .60, .43), (0, .40, -.148), (8.8, 5.42, .20), .14)
    block('Wood deck', (.50, .28, .16), (-.17, -.63, -.025), (7.56, 2.66, .12))
    for x in (-3.30, -2.46, -1.63, -.80, .03, .86, 1.69, 2.53, 3.36):
        block('Deck board', (.57, .35, .20), (x, -.63, .039), (.80, 2.63, .049), .015)
    house = load(greenhouse)
    dimensions = (8.71, 3.1, 2.84)
    place(house, 'Greenhouse', (0, 1.13, -.02), dimensions)
    for obj in house:
        if obj.type != 'MESH':
            continue
        if 'roof glass' in obj.name.lower():
            for mat in obj.data.materials:
                mat.use_nodes = True
                shader = mat.node_tree.nodes.get('Principled BSDF')
                shader.inputs['Base Color'].default_value = (.28, .74, .69, 1)
                shader.inputs['Alpha'].default_value = .30
                shader.inputs['Roughness'].default_value = .30
        elif 'glass' in obj.name.lower():
            obj.hide_render = True
    for index, x in enumerate(POTS):
        path = next(sources.glob('Medium Pot by*.glb'))
        pot = load(path)
        place(pot, 'Pots', (x, SOIL_Y, .065), (1.47, 1.40, .90), (index - 1) * 8)
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.56, depth=.055, location=(x, SOIL_Y, SOIL_Z - .025))
        bpy.context.object.data.materials.append(material('Pot soil', (.18, .078, .044)))
    tank = load(next(sources.glob('Water Tank Floor by*.glb')))
    place(tank, 'Water tank', (3.83, 1.2, -.01), (.92, 1.68, 1.04), -32)
    image = render(scene, temp, 'scene', *SIZE, (0, .25, .64), WORLD_VIEW, WORLD_WIDTH)
    bg = Image.new('RGBA', SIZE, '#BEE9DB')
    bg.alpha_composite(image)
    save(bg.convert('RGB'), 'scene', quality=95)
    points = []
    for x in POTS:
        uv = world_to_camera_view(scene, scene.camera, Vector((x, SOIL_Y, SOIL_Z)))
        points.append([round(uv.x * 100, 2), round((1 - uv.y) * 100, 2)])
    layout = {'pots': points, 'width': CROP_WIDTH / WORLD_WIDTH * 100, 'anchor': .5 + .87 * Vector(VIEW).normalized().y * -1 / CROP_WIDTH}
    (OUT / 'layout.json').write_text(json.dumps(layout, indent=2) + '\n', encoding='utf-8')
    cover = bg.copy()
    px = round(SIZE[0] * layout['width'] / 100)
    for (name, _, _), (x, y) in zip(CROP_SETUP, points):
        with Image.open(OUT / (name + '-4.webp')) as crop:
            cover.alpha_composite(crop.resize((px, px), Image.Resampling.LANCZOS),
                                  (round(SIZE[0] * x / 100 - px / 2),
                                   round(SIZE[1] * y / 100 - px * layout['anchor'])))
    cover.thumbnail((720, 432), Image.Resampling.LANCZOS)
    save(cover.convert('RGB'), 'cover', quality=91)


def watering_can(sources, temp):
    scene = standard_scene(12)
    can = load(next(sources.glob('Watering Can by*.glb')))
    place(can, 'Watering can', (0, 0, 0), (1.23, .81, 1.05), 16)
    image = render(scene, temp, 'can', FRAME, FRAME, (0, 0, .48), VIEW, 1.84)
    assert image.getchannel('A').getbbox()
    save(image, 'can', lossless=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sources', type=Path, required=True)
    parser.add_argument('--greenhouse', type=Path)
    parser.add_argument('--only', choices=('crops', 'stage'))
    args = parser.parse_args()
    if args.only != 'crops' and not args.greenhouse:
        parser.error('--greenhouse requires the source Blender model or its GLB export')
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    with TemporaryDirectory() as folder:
        temp = Path(folder)
        if args.only != 'stage':
            crops(args.sources, temp)
            watering_can(args.sources, temp)
        if args.only != 'crops':
            stage(args.sources, temp, args.greenhouse)
