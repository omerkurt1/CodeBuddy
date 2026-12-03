"""Render the restaurant demo from the four supplied asset packs."""
import argparse
import json
from math import cos, pi, sin
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'excavation'))
from render import bake_transform, bounds, camera_scene, render, save


OUTPUT = Path(__file__).resolve().parents[2] / 'assets' / 'kitchen'


def unpack(archive, path, folder):
    with ZipFile(archive) as package:
        target = folder / Path(path).name
        target.write_bytes(package.read(path))
    return target


def fit(obj, size, location=(0, 0, 0), angle=0, tilt=0):
    obj.location = (0, 0, 0)
    obj.scale = (1, 1, 1)
    obj.rotation_euler = (0, 0, 0)
    bpy.context.view_layer.update()
    obj.data = obj.data.copy()
    if tilt:
        obj.data.transform(Matrix.Rotation(tilt, 4, 'X'))
    minimum, maximum = bounds(obj)
    center = Vector(((minimum.x+maximum.x)/2, (minimum.y+maximum.y)/2, minimum.z))
    factor = size / max(maximum.x-minimum.x, maximum.y-minimum.y)
    for vertex in obj.data.vertices:
        vertex.co = (vertex.co - center) * factor
    obj.location = location
    obj.rotation_euler.z = angle
    bpy.context.view_layer.update()
    return obj


def material(name, color, roughness=.62):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return m


def color_texture(mat, path):
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    base = shader.inputs['Base Color']
    for link in list(base.links):
        mat.node_tree.links.remove(link)
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(path), check_existing=True)
    tex.interpolation = 'Closest'
    mat.node_tree.links.new(tex.outputs['Color'], base)
    shader.inputs['Roughness'].default_value = .77


def cube(name, center, size, color, edge=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material(name, color))
    bevel = obj.modifiers.new('Rounded corners', 'BEVEL')
    bevel.width = edge
    bevel.segments = 3
    obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def mesh_from_blend(path):
    with bpy.data.libraries.load(str(path), link=False) as (source, target):
        target.objects = source.objects
    meshes = []
    for obj in target.objects:
        bpy.context.collection.objects.link(obj)
        if obj.type == 'MESH':
            meshes.append(obj)
    bpy.context.view_layer.update()
    return bake_transform(meshes[0])


def bake_sprite(scene, temp, output, name):
    image = render(scene, temp, name, 430, 342, (0, 0, .04), (0, -2.55, 3.4), 1.47)
    save(image, output, name)


def bake_drop(scene, temp, output, name):
    image = render(scene, temp, name, 144, 112, (0, 0, .025), (0, -2.55, 3.4), .35)
    save(image, output, name)


def configure_scene(scene):
    scene.cycles.samples = 16
    scene.view_settings.view_transform = 'AgX'
    return scene


def pizza_scene(sources, temp, output):
    scene = configure_scene(camera_scene())
    cafe = sources / 'PizzaCafe.zip'
    fbx = unpack(cafe, 'PizzaCafe/PizzaAssets.fbx', temp)
    palette = unpack(cafe, 'PizzaCafe/Texture.png', temp)
    bpy.ops.import_scene.fbx(filepath=str(fbx))
    bpy.context.view_layer.update()
    models = {}
    for obj in list(scene.objects):
        if obj.type != 'MESH':
            continue
        models[obj.name] = bake_transform(obj)
        obj.hide_render = True
    color_texture(models['Dough'].data.materials[0], palette)

    def item(name, size, at=(0, 0, 0), angle=0):
        obj = models[name].copy()
        scene.collection.objects.link(obj)
        obj.hide_render = False
        return fit(obj, size, at, angle)

    # Wide source plate with an empty foreground for the editable dish.
    cube('Wall', (0, 1.65, 1.2), (7, .25, 3.8), (.034, .13, .17))
    cube('Floor', (0, .2, -.18), (7, 6, .3), (.12, .24, .27))
    cube('Prep table', (0, -.36, .27), (4.2, 1.62, .52), (.26, .105, .056))
    cube('Counter top', (0, -.36, .545), (4.25, 1.66, .1), (.53, .29, .15))
    cube('Trim', (0, 1.48, 1.03), (6, .08, .08), (.43, .18, .09))
    for i in range(10):
        cube('Tile', (-2.7+i*.6, 1.49, .79), (.56, .035, .38), (.06, .22, .26), .009)
    item('Oven', .93, (1.34, .88, 0), -pi/2)
    item('Cabinet2', 1.05, (-1.36, 1.04, 0), -pi/2)
    item('PlantSmall', .27, (-1.63, .88, .68))
    item('Sauce1', .13, (-1.11, .10, .60))
    item('RollingPin', .57, (-.97, -.31, .60), -.70)
    item('Plate', .51, (1.05, -.1, .60))
    item('Mushroom', .15, (1.02, -.17, .64))
    item('Mushroom', .13, (.87, .02, .64))
    save(render(scene, temp, 'pizza-counter', 1040, 690, (0, .04, .61), (0, -4.2, 3.2), 4.5), output, 'pizza-counter')

    for obj in scene.objects:
        if obj.type == 'MESH':
            obj.hide_render = True
    dough = item('Dough', .98)
    bake_sprite(scene, temp, output, 'pizza-0')
    sauce = item('KetchupPizza', .83, (0, 0, .033))
    bake_sprite(scene, temp, output, 'pizza-1')

    kit = sources / 'KayKit_Restaurant_Bits_1.0_FREE.zip'
    base = 'KayKit_Restaurant_Bits_1.0_FREE/Assets/gltf/'
    geo = unpack(kit, base+'food_ingredient_cheese_chopped.gltf', temp)
    meta = json.loads(geo.read_text(encoding='utf-8-sig'))
    for element in meta['buffers'] + meta.get('images', []):
        if element.get('uri') and not element['uri'].startswith('data:'):
            unpack(kit, base+element['uri'].replace('%20', ' '), temp)
    current = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(geo))
    bpy.context.view_layer.update()
    cheese = bake_transform(next(obj for obj in scene.objects if obj not in current and obj.type == 'MESH'))
    cheese.hide_render = True
    pieces = []
    for i in range(11):
        a = i * 2.399963
        radius = .11 + .265 * (i / 10) ** .5
        copy = cheese.copy()
        scene.collection.objects.link(copy)
        copy.hide_render = False
        pieces.append(fit(copy, .085, (cos(a)*radius, sin(a)*radius, .047), a))
    bake_sprite(scene, temp, output, 'pizza-2')
    sausage = []
    for i in range(7):
        angle = i * 2 * pi / 7
        sausage.append(item('SausageSliceSmall', .116, (cos(angle)*.29, sin(angle)*.29, .062)))
    bake_sprite(scene, temp, output, 'pizza-3')
    for obj in [dough, sauce, *pieces, *sausage]:
        obj.hide_render = True
    baked = item('PizzaPepperoni', 1.01)
    bake_sprite(scene, temp, output, 'pizza-4')
    box = item('PizzaBoxOpened', 1.25, (0, 0, 0))
    baked.location.z = .085
    bake_sprite(scene, temp, output, 'pizza-5')
    box.hide_render = True
    baked.hide_render = True

    shop = sources / 'PizzaShopKit_FreeSample_v1.0.zip'
    packaged = unpack(shop, 'Food/SM_PizzaBox_Closed.fbx', temp)
    box_palette = unpack(shop, 'Textures/PSK_Palette.png', temp)
    current = set(scene.objects)
    bpy.ops.import_scene.fbx(filepath=str(packaged))
    bpy.context.view_layer.update()
    parcel = bake_transform(next(obj for obj in scene.objects if obj not in current and obj.type == 'MESH'))
    if not parcel.data.materials:
        parcel.data.materials.append(material('Box', (.64, .34, .18)))
    color_texture(parcel.data.materials[0], box_palette)
    fit(parcel, 1.19, angle=-.10)
    bake_sprite(scene, temp, output, 'pizza-box')
    parcel.hide_render = True
    cheese.hide_render = False
    fit(cheese, .23)
    bake_drop(scene, temp, output, 'drop-cheese')
    cheese.hide_render = True
    item('SausageSliceSmall', .23)
    bake_drop(scene, temp, output, 'drop-sucuk')


def sushi_scene(sources, temp, output):
    scene = configure_scene(camera_scene())
    archive = next(sources.glob('Sushi Restaurant Kit*.zip'))
    base = 'Sushi Restaurant Kit - May 2023/'

    def item(folder, name, size, at=(0, 0, 0), angle=0, tilt=0):
        path = unpack(archive, base+folder+'/Blends/'+name+'.blend', temp)
        return fit(mesh_from_blend(path), size, at, angle, tilt)

    cube('Wall', (0, 1.6, 1.14), (7, .22, 3.8), (.035, .18, .15))
    cube('Floor', (0, .4, -.18), (7, 6, .3), (.11, .23, .21))
    cube('Prep table', (0, -.37, .28), (4.25, 1.68, .52), (.22, .095, .061))
    cube('Counter top', (0, -.37, .545), (4.28, 1.7, .1), (.45, .215, .108))
    for i in range(10):
        cube('Vertical board', (-2.75+i*.61, 1.48, 1.02), (.56, .051, 1.65), (.055, .24, .19), .008)
    cube('Shelf', (0, 1.20, 1.12), (3.5, .55, .07), (.32, .138, .076))
    for x in (-1.32, -.78, 1.30):
        item('Environment', 'Environment_Bowl', .33, (x, 1.10, 1.16))
    item('Environment', 'Environment_Plate', .54, (1.1, -.06, .60))
    item('Environment', 'Environment_Bowl', .34, (-1.19, -.03, .60))
    item('Environment', 'Environment_WoodenBoard', .57, (-1.22, -.42, .6), -.3)
    save(render(scene, temp, 'sushi-counter', 1040, 690, (0, .04, .61), (0, -4.2, 3.2), 4.5), output, 'sushi-counter')

    for obj in scene.objects:
        if obj.type == 'MESH':
            obj.hide_render = True
    board = item('Environment', 'Environment_WoodenBoard', 1.25)
    nori = item('Food', 'FoodIngredient_Nori', .79, (0, 0, .222))
    bake_sprite(scene, temp, output, 'sushi-0')
    rice = []
    for i in range(4):
        for j in range(3):
            rice.append(item('Food','FoodIngredient_Rice', .205, (-.29+i*.193, -.18+j*.18, .247), (i+j)*.41))
    bake_sprite(scene, temp, output, 'sushi-1')
    fish = []
    for i in range(3):
        fish.append(item('Food','FoodIngredient_Salmon', .245, (-.25+i*.25, .01, .325), pi/2))
        bake_sprite(scene, temp, output, f'sushi-{i+2}')
    for obj in [nori, *rice, *fish]:
        obj.hide_render = True
    roll = item('Food', 'Food_Roll', .83, (0, 0, .222), pi/2, pi/2)
    bake_sprite(scene, temp, output, 'sushi-5')
    roll.hide_render = True
    board.hide_render = True
    item('Environment', 'Environment_Plate', 1.13)
    for j in range(2):
        for i in range(3):
            item('Food', 'Food_SalmonRoll', .245, (-.29+i*.29, -.14+j*.28, .082), (i+j)*.34)
    bake_sprite(scene, temp, output, 'sushi-6')
    for obj in scene.objects:
        if obj.type == 'MESH':
            obj.hide_render = True
    item('Food', 'FoodIngredient_Salmon', .23)
    bake_drop(scene, temp, output, 'drop-salmon')


def lesson_sushi_sprites(sources, temp, output):
    scene = configure_scene(camera_scene())
    archive = next(sources.glob('Sushi Restaurant Kit*.zip'))
    base = 'Sushi Restaurant Kit - May 2023/'
    plate = mesh_from_blend(unpack(archive, base + 'Environment/Blends/Environment_Plate.blend', temp))
    fit(plate, 1.13)
    bake_sprite(scene, temp, output, 'sushi-plate')
    plate.hide_render = True
    piece = mesh_from_blend(unpack(archive, base + 'Food/Blends/Food_SalmonRoll.blend', temp))
    fit(piece, .24)
    bake_drop(scene, temp, output, 'sushi-slice')


def panda_scene(sources, temp, output):
    scene = configure_scene(camera_scene())
    archive = next(sources.glob('Sushi Restaurant Kit*.zip'))
    base = 'Sushi Restaurant Kit - May 2023/Characters/With Knife and Pan/Blends/'
    panda = unpack(archive, base+'Panda.blend', temp)
    atlas = bpy.data.images.load(str(unpack(archive, base+'Sushi_Atlas.png', temp)))
    with bpy.data.libraries.load(str(panda), link=False) as (source, target):
        target.objects = source.objects
        target.actions = ['Idle', 'Assembly_Loop', 'Chop_Loop', 'Yes']
    for obj in target.objects:
        bpy.context.collection.objects.link(obj)
    for obj in target.objects:
        for slot in obj.material_slots:
            for node in slot.material.node_tree.nodes:
                if node.type == 'TEX_IMAGE':
                    node.image = atlas
    rig = next(obj for obj in target.objects if obj.type == 'ARMATURE')
    rig.animation_data_clear()
    animation = rig.animation_data_create()
    knife = next(obj for obj in target.objects if obj.name == 'Knife')
    next(obj for obj in target.objects if obj.name == 'Pan').hide_render = True
    for label, action in [('idle', 'Idle'), ('work', 'Assembly_Loop'), ('chop', 'Chop_Loop'), ('yes', 'Yes')]:
        knife.hide_render = label != 'chop'
        fractions = (.2,) if label == 'idle' else tuple(i / 8 for i in range(8))
        clip = next(action_asset for action_asset in target.actions if action_asset.name == action)
        animation.action = clip
        start, end = clip.frame_range
        for i, fraction in enumerate(fractions):
            scene.frame_set(round(start + fraction * (end - start)))
            name = f'panda-{label}-{i}'
            save(render(scene, temp, name, 306, 350, (0, 0, 1.67), (1.85, -6.6, 3.5), 3.85), output, name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, default=Path.home()/'Downloads')
    parser.add_argument('--only', choices=['pizza', 'sushi', 'panda', 'lesson-sushi'])
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='codebuddy-restaurants-') as folder:
        temp = Path(folder)
        if args.only in (None, 'pizza'):
            pizza_scene(args.sources, temp, OUTPUT)
        if args.only in (None, 'sushi'):
            sushi_scene(args.sources, temp, OUTPUT)
        if args.only in (None, 'sushi', 'panda'):
            panda_scene(args.sources, temp, OUTPUT)
        if args.only in (None, 'lesson-sushi'):
            lesson_sushi_sprites(args.sources, temp, OUTPUT)


if __name__ == '__main__':
    main()
