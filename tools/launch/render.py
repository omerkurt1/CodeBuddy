"""Build the launch demo artwork from the two Quaternius archives."""
import argparse
import json
from math import pi
from pathlib import Path, PurePosixPath
from random import Random
from tempfile import TemporaryDirectory
from urllib.parse import unquote
from zipfile import ZipFile
import sys

import bpy
import bmesh
from mathutils import Vector
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'excavation'))
from render import bake_transform, bounds, camera_scene, render, save

OUTPUT = Path(__file__).resolve().parents[2] / 'assets' / 'launch'
WIDTH, HEIGHT = 840, 508


def import_asset(archive, part, temp):
    folder = temp / part
    folder.mkdir(exist_ok=True)
    with ZipFile(archive) as package:
        names = set(package.namelist())
        member = next(PurePosixPath(n) for n in sorted(names) if n.endswith('/' + part + '.gltf'))
        model = folder / member.name
        model.write_bytes(package.read(str(member)))
        definition = json.loads(model.read_bytes())
        for key in ('buffers', 'images'):
            for entry in definition.get(key, []):
                uri = unquote(entry.get('uri', ''))
                if not uri or uri.startswith('data:'):
                    continue
                path = str(member.parent / uri)
                if path not in names:
                    path = next(n for n in names if n.endswith('/Textures/' + PurePosixPath(uri).name))
                destination = folder / uri
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(package.read(path))
    previous = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(model))
    bpy.context.view_layer.update()
    return [item for item in bpy.context.scene.objects if item not in previous and item.type == 'MESH']


def material(name, rgb, emission=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = .6
    shader.inputs['Emission Color'].default_value = (*rgb, 1)
    shader.inputs['Emission Strength'].default_value = emission
    return mat


def box(name, at, dimensions, mat, bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    item = bpy.context.object
    item.name = name
    item.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    item.data.materials.append(mat)
    if bevel:
        edge = item.modifiers.new('Rounded edges', 'BEVEL')
        edge.width, edge.segments = bevel, 2
    return item


def sphere(at, radius, mat, subdivisions=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=radius, location=at)
    item = bpy.context.object
    item.data.materials.append(mat)
    return item


def prop(archive, name, temp, scale, at, rotation=(0, 0, 0), clear_glass=False):
    item = bake_transform(import_asset(archive, name, temp)[0])
    if clear_glass:
        geometry = bmesh.new()
        geometry.from_mesh(item.data)
        bmesh.ops.delete(geometry, geom=[f for f in geometry.faces
            if item.data.materials[f.material_index].name.startswith('M_Glass')], context='FACES')
        geometry.to_mesh(item.data)
        geometry.free()
    low, high = bounds(item)
    origin = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    for vertex in item.data.vertices:
        vertex.co -= origin
    item.scale = (scale, scale, scale) if isinstance(scale, (float, int)) else scale
    item.location, item.rotation_euler = at, rotation
    return item


def sky(planet_height=3.05):
    box('Sky', (0, 6.9, 1.7), (25, .1, 13), material('Space blue', (.012, .029, .077), .55), 0)
    cool = material('Starlight', (.27, .55, .94), 3.8)
    warm = material('Warm stars', (.80, .66, .42), 2.5)
    rng = Random(24)
    for index in range(52):
        box('Star', (rng.uniform(-10, 10), 6.76, rng.uniform(.4, 7.0)),
            (.022 if index % 6 else .041, .018, .022 if index % 6 else .041),
            warm if index % 7 == 0 else cool, 0)
    sphere((1.0, 5.18, planet_height), 1.11, material('Turquoise planet', (.05, .44, .52), .09), 4)
    bpy.ops.mesh.primitive_torus_add(major_segments=72, minor_segments=8, major_radius=1.48, minor_radius=.074,
                                    location=(1.0, 5.18, planet_height), rotation=(.44, -.31, -.35))
    bpy.context.object.data.materials.append(material('Ice ring', (.50, .69, .69), .18))


def frame(scene, temp, name, at, offset, scale):
    save(render(scene, temp, name, WIDTH, HEIGHT, at, offset, scale), OUTPUT, name)


def place_finn(scene, space, temp, position):
    meshes = import_asset(space, 'Astronaut_FinnTheFrog', temp)
    for mesh in meshes:
        mesh.hide_render = mesh.name.startswith(('Pistol', 'Icosphere'))
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    rig.animation_data.action = next(a for a in bpy.data.actions if (a.name == 'Idle' or a.name.startswith('Idle_')) and 'Gun' not in a.name)
    rig.scale = (.98, .98, .98)
    rig.location = position
    rig.rotation_euler.z = -.16
    scene.frame_set(8)


def finn(space, temp):
    scene = camera_scene()
    scene.cycles.samples = 16
    place_finn(scene, space, temp, (0, 0, .018))
    art = render(scene, temp, 'finn', 440, 440, (0, 0, 1.2), (0, -8.2, .42), 3.25)
    assert art.getbbox(), 'Finn frame must be visible'
    save(art, OUTPUT, 'finn')


def room(space, kit, temp):
    scene = camera_scene()
    scene.cycles.samples = 10
    sky(2.43)
    navy = material('Panel navy', (.039, .15, .20))
    dark = material('Deep blue', (.021, .069, .117))
    cyan = material('Guide lights', (.10, .63, .66), 1.3)
    box('Deck', (0, -.8, -.075), (12, 7, .15), navy)
    box('Window sill', (0, 2.6, .19), (9, .36, .38), dark)
    box('Ceiling', (0, 2.6, 3.87), (9, .45, .29), dark)
    for x in (-4.3, 4.3):
        box('Window column', (x, 2.6, 2.0), (.72, .58, 4), navy)
    prop(kit, 'Platform_Window_Wide', temp, (1.13, .88, .72), (0, 2.57, 3.63), (pi/2, 0, 0), True)
    for x in (-3.3, 3.3):
        box('Angled window support', (x, 2.49, 1.95), (.13, .18, 3.25), dark).rotation_euler.y = .12 if x < 0 else -.12
    box('Window light', (0, 2.37, .35), (7.2, .10, .048), cyan)
    for x in (-3.8, 3.8):
        box('Aisle light', (x, -.30, .012), (.025, 3.2, .022), cyan)
    console = prop(kit, 'Prop_Computer', temp, 1.17, (-2.12, .32, .08), (0, 0, -.15))
    display = next(mat for mat in console.data.materials if mat.name.startswith('M_Decal_Screen'))
    shader = display.node_tree.nodes.get('Principled BSDF')
    if shader:
        shader.inputs['Emission Color'].default_value = (.03, .42, .45, 1)
        shader.inputs['Emission Strength'].default_value = .2
    floor = material('Console plinth', (.065, .19, .26))
    box('Console plinth', (-2.12, .32, .04), (1.41, 1.35, .12), floor, .11)

    place_finn(scene, space, temp, (1.47, .22, .018))
    frame(scene, temp, 'room', (0, .52, 1.52), (0, -8.2, 1.1), 8.7)


def hangar(space, kit, temp):
    scene = camera_scene()
    scene.cycles.samples = 8
    sky()
    floor = material('Hangar titanium', (.072, .15, .23))
    dark = material('Hangar structure', (.042, .09, .15))
    trim = material('Launch amber', (.89, .41, .084), 1.1)
    box('Apron', (0, -1.8, -.14), (15, 10.6, .27), floor, .05)
    box('Hangar header', (0, 1.7, 3.20), (12, 1.01, .65), dark)
    for x in (-4.9, 4.9):
        box('Hangar pier', (x, 1.74, 1.4), (2.5, .92, 3.3), dark)
    for x in (-2.3, 2.3):
        box('Pad rail', (x, -.8, .012), (.09, 3.8, .033), trim, 0)
    for x in (-3.28, 3.28):
        box('Gate light', (x, 1.13, 1.46), (.05, .045, 2.65), trim)
    left = prop(kit, 'Door_Simple', temp, (1.57, 1.26, .74), (-1.656, 1.58, .02))
    right = left.copy()
    scene.collection.objects.link(right)
    right.scale.x *= -1
    for i, gap in enumerate((0, .85, 1.7, 3.0)):
        left.location.x = -1.656 - gap
        right.location.x = 1.656 + gap
        frame(scene, temp, f'hangar-{i}', (0, .06, 1.39), (0, -8.6, 2.05), 9.85)

    scene = camera_scene()
    scene.cycles.samples = 12
    prop(space, 'Spaceship_FinnTheFrog', temp, .29, (0, 0, 0), (0, 0, -.29))
    art = render(scene, temp, 'ship', 500, 260, (0, 0, .49), (2.68, -7.8, 3.05), 3.88)
    save(art, OUTPUT, 'ship')
    with Image.open(OUTPUT / 'hangar-3.webp') as open_gate:
        cover = open_gate.convert('RGBA').resize((420, 254), Image.Resampling.LANCZOS)
    art.thumbnail((225, 116), Image.Resampling.LANCZOS)
    cover.alpha_composite(art, ((420 - art.width)//2, 118))
    save(cover, OUTPUT, 'cover')


def fan(kit, temp):
    scene = camera_scene()
    scene.cycles.samples = 8
    meshes = import_asset(kit, 'Prop_Fan_Small', temp)
    for mesh in meshes:
        mesh.hide_render = mesh.name.startswith('Icosphere')
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    clip = next(a for a in bpy.data.actions if a.name.startswith('Fan_Idle'))
    rig.animation_data.action = clip
    start, end = clip.frame_range
    atlas = Image.new('RGBA', (128 * 4, 128 * 2))
    for i in range(8):
        scene.frame_set(round(start + (end - start) * i / 8))
        image = render(scene, temp, 'fan', 128, 128, (0, 0, 0), (0, 0, 5), 2.1)
        atlas.paste(image, (i % 4 * 128, i // 4 * 128))
    save(atlas, OUTPUT, 'fan')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--only', choices=['room', 'hangar', 'fan', 'finn'])
    args = parser.parse_args()
    space = next(args.sources.glob('Ultimate Space Kit*.zip'))
    kit = args.sources / 'Modular SciFi MegaKit[Standard].zip'
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='codebuddy-launch-') as directory:
        temp = Path(directory)
        if args.only in (None, 'room'):
            room(space, kit, temp)
        if args.only in (None, 'hangar'):
            hangar(space, kit, temp)
        if args.only in (None, 'fan'):
            fan(kit, temp)
        if args.only in (None, 'finn'):
            finn(space, temp)


if __name__ == '__main__':
    main()
