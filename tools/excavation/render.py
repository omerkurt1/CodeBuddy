"""Render Hazine Avcisi art from the credited source files using Blender and Pillow."""
import argparse
from math import radians, sin
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from mathutils import Matrix, Quaternion, Vector
from PIL import Image, ImageDraw, ImageOps


def unpack(archive, name, folder):
    with ZipFile(archive) as source:
        path = folder / Path(name).name
        path.write_bytes(source.read(name))
        return path


def import_meshes(path):
    existing = set(bpy.context.scene.objects)
    if path.suffix == '.glb':
        bpy.ops.import_scene.gltf(filepath=str(path))
    else:
        bpy.ops.import_scene.fbx(filepath=str(path))
    bpy.context.view_layer.update()
    return [obj for obj in bpy.context.scene.objects if obj not in existing and obj.type == 'MESH']


def bake_transform(obj):
    obj.data = obj.data.copy()
    obj.data.transform(obj.matrix_world)
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    return obj


def bounds(obj):
    points = [obj.matrix_world @ vertex.co for vertex in obj.data.vertices]
    return tuple(Vector(tuple(fn(p[i] for p in points) for i in range(3))) for fn in (min, max))


def tint(obj, material_index, color, metallic=0):
    material = obj.data.materials[material_index].copy()
    obj.data.materials[material_index] = material
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    base = shader.inputs['Base Color']
    for link in list(base.links):
        material.node_tree.links.remove(link)
    base.default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = .48


def camera_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.film_transparent = True
    scene.world = bpy.data.worlds.new('Ambient')
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes['Background']
    ambient.inputs[0].default_value = (.75, .83, 1, 1)
    ambient.inputs[1].default_value = .45
    scene.view_settings.view_transform = 'AgX'
    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    scene.camera.data.type = 'ORTHO'
    for location, color, power, size in [
        ((-3, -4, 6), (1, .89, .72), 490, 4),
        ((4, 2, 5), (.64, .83, 1), 550, 4),
        ((3, -4, 2), (.76, .83, 1), 180, 3),
    ]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.rotation_euler = (Vector((0, 0, 1)) - light.location).to_track_quat('-Z', 'Y').to_euler()
        light.data.color, light.data.energy, light.data.size = color, power, size
    return scene


def render(scene, temp, name, width, height, target, offset, scale):
    camera = scene.camera
    camera.location = Vector(target) + Vector(offset)
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.filepath = str(temp / (name + '.png'))
    bpy.ops.render.render(write_still=True)
    with Image.open(scene.render.filepath) as image:
        return image.copy()


def save(image, output, name):
    image.save(output / (name + '.webp'), 'WEBP', quality=89, method=6)
    print('Rendered', name, flush=True)


def fox_art(downloads, temp, output, preview):
    scene = camera_scene()
    pack = downloads / 'Cute-Pets-Wildlife-FREE-Sample-CC0.zip'
    import_meshes(unpack(pack, 'GLB/animal_fox.glb', temp))
    rig = bpy.data.objects['fox']
    for obj in scene.objects:
        if obj.type == 'MESH':
            obj.hide_render = obj.name != 'fox_LOD0'
    walk = bpy.data.actions['walk_fox']
    animation = rig.animation_data
    for track in animation.nla_tracks:
        track.mute = True
    scene.render.fps = 24

    def pose(bone_name, angle, axis=(1, 0, 0)):
        bone = rig.pose.bones[bone_name]
        local_axis = bone.bone.matrix_local.to_3x3().inverted() @ Vector(axis)
        bone.rotation_mode = 'QUATERNION'
        bone.rotation_quaternion = Quaternion(local_axis, radians(angle))

    def reset():
        animation.action = None
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)

    def scratch(frame):
        # Alternate paws. A forward reach lifts at the elbow before pulling soil back.
        for side, (upper, lower) in zip(('L', 'R'), frame):
            pose('FrontUpperLeg_' + side, upper)
            pose('FrontLowerLeg_' + side, lower)

    def lower_head(angle):
        pose('Neck', angle * .5)
        pose('Head', angle * .5)
        pose('Ear_L', -angle * .3, (0, 1, 0))
        pose('Ear_R', angle * .3, (0, 1, 0))

    def render_fox(name):
        # Keep the body and the camera framing consistent across pose changes.
        target = (0, .07, .28)
        offset = (-2.55, -.95, 1.0)
        sprite = render(scene, temp, name, 320, 240, target, offset, 1.16)
        save(sprite, output, name)

    reset()
    render_fox('fox-ready')
    for i, (head, ear) in enumerate([(0, 0), (13, 12), (24, -10), (15, 9), (4, 4)]):
        reset()
        lower_head(head)
        pose('Ear_L', ear, (0, 0, 1))
        pose('Tail_2', -ear, (0, 0, 1))
        render_fox(f'fox-sniff-{i}')
    for i, frame in enumerate([
        ((-21, -17), (3, 7)), ((-45, 26), (7, -3)), ((13, -15), (-35, 22)),
        ((7, -4), (-49, 26)), ((-37, 19), (16, -16)), ((-10, 2), (3, 3)),
    ]):
        reset()
        pose('Spine', 5)
        lower_head(23 if i in (2, 4) else 15)
        scratch(frame)
        pose('Tail_1', -8)
        pose('Tail_2', 9 if i % 2 else -10, (0, 0, 1))
        render_fox(f'fox-dig-{i}')
    if preview:
        return

    for i, (head, lean) in enumerate([(11, 4), (20, 5), (-23, -7), (-9, -3)]):
        reset()
        pose('Spine', lean)
        lower_head(head)
        pose('Tail_2', 20 - i * 10, (0, 0, 1))
        render_fox(f'fox-blocked-{i}')

    reset()
    animation.action = walk
    for i, frame in enumerate((0, 4, 9, 14)):
        scene.frame_set(frame)
        render_fox(f'fox-walk-{i}')

    for i, (head, tail) in enumerate([(13, -19), (-7, 24), (-17, -23), (-6, 10)]):
        reset()
        lower_head(head)
        pose('Tail_1', -13)
        pose('Tail_2', tail, (0, 0, 1))
        render_fox(f'fox-found-{i}')


def fit(obj, height, position=(0, 0, 0)):
    a, b = bounds(obj)
    factor = height / (b.z - a.z)
    center = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z))
    for vertex in obj.data.vertices:
        vertex.co = (vertex.co - center) * factor
    obj.location = position
    return obj


def nature(downloads, temp, name):
    bundle = downloads / 'FBX-20261129T165535Z-1-001.zip'
    return bake_transform(import_meshes(unpack(bundle, 'FBX/' + name + '.fbx', temp))[0])


def world_art(downloads, pirate, temp, output):
    scene = camera_scene()
    rock = fit(nature(downloads, temp, 'Rock_2'), 1.28)
    tint(rock, 0, (.195, .18, .19))
    save(render(scene, temp, 'rock', 230, 192, (0, 0, .63), (2.6, -6, 3.1), 2.35), output, 'rock')

    rock.hide_render = True
    textures = temp / 'Textures'
    textures.mkdir()
    unpack(pirate, 'Models/GLB format/Textures/colormap.png', textures)
    base, lid = import_meshes(unpack(pirate, 'Models/GLB format/chest.glb', temp))
    if base.name == 'lid':
        base, lid = lid, base
    lid.animation_data_clear()
    lid.rotation_mode = 'XYZ'
    lid.rotation_euler = (0, 0, 0)
    coin = bpy.data.materials.new('Hazine altini')
    coin.diffuse_color = (.96, .45, .034, 1)
    for x, y, z, radius, tilt in [
        (-.30, -.21, .37, .17, 7), (-.02, -.20, .43, .16, -12), (.22, -.23, .36, .16, 8),
        (.27, .13, .38, .16, 12), (-.23, .14, .38, .15, -16), (.03, .12, .45, .15, 16),
        (.09, -.07, .50, .15, -12), (-.19, -.07, .48, .17, 24),
    ]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=radius, depth=.065, location=(x, y, z))
        bpy.context.object.rotation_euler.y = radians(tilt)
        bpy.context.object.data.materials.append(coin)
    for name, angle in [('chest-closed', 0), ('chest-lifting', -43), ('chest-open', -96)]:
        lid.rotation_euler.x = radians(angle)
        save(render(scene, temp, name, 252, 218, (0, 0, .76), (2.5, -6, 3.5), 2.65), output, name)

    scene = camera_scene()
    tree = fit(nature(downloads, temp, 'NormalTree_1'), 1.75, (4.04, .30, -.62))
    tint(tree, 0, (.28, .115, .052))
    tint(tree, 1, (.16, .47, .155))
    for x, y, scale in [(-4.25, .13, .65), (-3.34, .25, .38), (-.85, .56, .35), (1.05, .63, .35), (2.35, .25, .43), (4.61, -.10, .46)]:
        bush = fit(nature(downloads, temp, 'Bush_Small_Flowers'), scale, (x, y, -.61))
        tint(bush, 0, (.16, .48, .23))
        tint(bush, 1, (.96, .65, .15))
    surface_rock = fit(nature(downloads, temp, 'Rock_2'), .36, (-4.63, .03, -.65))
    tint(surface_rock, 0, (.27, .35, .34))
    # A low uneven section of turf joins the model scenery to the strata.
    coords = [-5.5 + i * .30 for i in range(38)]
    turf = [(x, -.42, -.63 + sin(x * 2.08) * .056 + sin(x * 4.46) * .025) for x in coords]
    vertices = turf + [(x, 1.2, z + .07) for x, _, z in turf] + [(x, -.42, -.93) for x, _, _ in turf]
    n = len(coords)
    faces = [(i, i + 1, i + n + 1, i + n) for i in range(n - 1)]
    faces += [(i+n*2, i+1+n*2, i+1, i) for i in range(n - 1)]
    mesh = bpy.data.meshes.new('Turf edges')
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    turf_object = bpy.data.objects.new('Turf', mesh)
    scene.collection.objects.link(turf_object)
    for name, color in [('Turf top', (.23, .42, .15, 1)), ('Dirt lip', (.30, .137, .065, 1))]:
        material = bpy.data.materials.new(name)
        material.diffuse_color = color
        mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.material_index = int(polygon.index >= n - 1)

    width, height = 1120, 250
    props = render(scene, temp, 'surface', width, height, (0, 0, .08), (0, -10, 1.35), 10.6)
    sky = Image.new('RGB', (width, height))
    painter = ImageDraw.Draw(sky)
    for y in range(height):
        a = y / (height - 1)
        color = tuple(round(start * (1 - a) + stop * a) for start, stop in zip((72, 155, 197), (194, 233, 229)))
        painter.line((0, y, width, y), fill=color)
    for index, (tone, level, amp) in enumerate([((132, 190, 187), 153, 16), ((108, 164, 152), 175, 10)]):
        ridge = [(x, level + sin(x / 99 + index) * amp + sin(x / 31) * 3) for x in range(0, width + 10, 10)]
        painter.polygon(ridge + [(width, height), (0, height)], fill=tone)
    sky.paste(props, (0, 0), props)
    save(sky.crop((0, 0, width, height - 16)), output, 'surface')

    dirt = unpack(downloads / 'cracked_red_ground_4k.blend.zip', 'textures/cracked_red_ground_diff_4k.jpg', temp)
    with Image.open(dirt) as original:
        texture = ImageOps.autocontrast(ImageOps.grayscale(original.resize((1120, 1120))))
    texture = texture.crop((0, 168, width, 958))
    bands = [
        ('#70483f', '#d39369'),
        ('#70423e', '#bd7756'),
        ('#4e3343', '#95605b'),
    ]
    soil = ImageOps.colorize(texture, *bands[0])
    soil_width, soil_height = soil.size
    for index, colors in enumerate(bands[1:], start=1):
        y = soil_height * (index * .32)
        ridge = [(x, round(y + sin(x / 244 + index * 2) * 24 + sin(x / 79) * 8))
                 for x in range(0, soil_width + 10, 10)]
        mask = Image.new('L', soil.size)
        ImageDraw.Draw(mask).polygon(ridge + [(soil_width, soil_height), (0, soil_height)], fill=255)
        soil.paste(ImageOps.colorize(texture, *colors), (0, 0), mask)
        ImageDraw.Draw(soil).line(ridge, fill=('#9B674C', '#775057')[index - 1], width=3)
    save(soil, output, 'soil')


def cover_art(output):
    with Image.open(output / 'surface.webp') as surface, Image.open(output / 'soil.webp') as soil, \
         Image.open(output / 'fox-ready.webp') as character, Image.open(output / 'chest-closed.webp') as chest:
        cover = Image.new('RGB', (430, 245))
        cover.paste(soil.resize((430, 140), Image.Resampling.LANCZOS), (0, 105))
        cover.paste(surface.resize((430, 105), Image.Resampling.LANCZOS), (0, 0))
        character = character.resize((236, 177), Image.Resampling.LANCZOS)
        chest = chest.resize((112, 97), Image.Resampling.LANCZOS)
        cover.paste(character, (25, -3), character)
        cover.paste(chest, (230, 137), chest)
        save(cover, output, 'cover')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--pirate', type=Path)
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--only', choices=['fox', 'world'])
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[2] / 'assets' / 'excavation')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='codebuddy-excavation-') as folder:
        temp = Path(folder)
        if args.only != 'world':
            fox_art(args.sources, temp, args.output, args.preview)
        if args.only != 'fox' and not args.preview:
            world_art(args.sources, args.pirate or args.sources / 'kenney_pirate-kit_2.1.zip', temp, args.output)
        if not args.preview:
            cover_art(args.output)


if __name__ == '__main__':
    main()
