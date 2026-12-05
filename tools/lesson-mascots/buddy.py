"""Render Buddy's greeting and nod from the supplied Chill Capybara package."""
import argparse
from math import pi, sin
from pathlib import Path
import runpy
from tarfile import open as tar_open
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix, Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
render_tools = runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
SIZE = 384
COUNT = 12


def source(package, temp):
    output = temp / 'idle.glb'
    with tar_open(package) as archive:
        for member in archive.getmembers():
            if member.name.endswith('/pathname') and archive.extractfile(member).read().endswith(b'/Capybara_3d_model_idle.glb'):
                output.write_bytes(archive.extractfile(member.name.rsplit('/', 1)[0] + '/asset').read())
                return output
    raise ValueError('The archive has no animated Capybara GLB')


def bounds(mesh):
    evaluated = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    vertices = [evaluated.matrix_world @ vertex.co for vertex in evaluated.data.vertices]
    return [Vector(tuple(fn(point[i] for point in vertices) for i in range(3))) for fn in (min, max)]


def rotate(rig, name, angle, axis):
    bone = rig.pose.bones[name]
    rotation = rig.matrix_world.to_3x3().normalized()
    turn = rotation.inverted() @ Matrix.Rotation(angle, 3, axis) @ rotation
    bone.matrix = Matrix.Translation(bone.head) @ turn.to_4x4() @ Matrix.Translation(-bone.head) @ bone.matrix


def bake(package, temp, preview):
    scene = render_tools['camera_scene']()
    scene.cycles.samples = 12
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    bpy.ops.import_scene.gltf(filepath=str(source(package, temp)))
    rig = bpy.data.objects['rig']
    mesh = bpy.data.objects['Capybara_3d_model']
    for obj in scene.objects:
        if obj.type == 'MESH' and obj != mesh:
            obj.hide_render = True
    scene.frame_set(1)
    lo, hi = bounds(mesh)
    size = hi.z - lo.z
    center = (lo + hi) * .5
    for light in [obj for obj in scene.objects if obj.type == 'LIGHT']:
        light.location = center + light.location * size / 2
        light.data.size *= size / 2
        light.data.energy *= (size / 2) ** 2 * 1.28
        light.rotation_euler = (center - light.location).to_track_quat('-Z', 'Y').to_euler()

    poses = []
    for index in range(COUNT):
        scene.frame_set(1 + round(index / (COUNT - 1) * 22))
        poses.append([bone.matrix_basis.copy() for bone in rig.pose.bones])
    rig.animation_data_clear()

    for clip in ('greet', 'nod'):
        sheet = Image.new('RGBA', (SIZE * 4, SIZE * 3))
        for index in range(COUNT):
            if preview and index not in (0, 5):
                continue
            t = index / (COUNT - 1)
            for bone, basis in zip(rig.pose.bones, poses[index]):
                bone.matrix_basis = basis
            bpy.context.view_layer.update()
            motion = sin(pi * t) ** 2
            rotate(rig, 'head0', -.25 * sin(2 * pi * t) * motion, 'X')
            if clip == 'greet':
                rotate(rig, 'leg_front_left_top1', -1.38 * motion, 'X')
                bpy.context.view_layer.update()
                rotate(rig, 'leg_front_left_top1', .57 * motion, 'Y')
                bpy.context.view_layer.update()
                rotate(rig, 'leg_front_left_foot', (.25 + .34 * sin(t * 6 * pi)) * motion, 'Y')
            bpy.context.view_layer.update()
            art = render_tools['render'](scene, temp, clip, SIZE, SIZE, center, (size * .37, -size * 1.7, size * .24),
                                         max(size, hi.y - lo.y) * 1.13)
            assert art.getchannel('A').getbbox()
            if preview:
                art.save(preview / f'{clip}-{index}.png')
            sheet.paste(art, (index % 4 * SIZE, index // 4 * SIZE))
        if not preview:
            out = ROOT / 'assets' / 'lesson-mascots'
            out.mkdir(parents=True, exist_ok=True)
            sheet.save(out / f'buddy-{clip}.webp', 'WEBP', quality=93, method=4)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package', type=Path)
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    if args.preview:
        args.preview.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as folder:
        bake(args.package, Path(folder), args.preview)
