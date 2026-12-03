"""Render CodeBuddy's dance stage and animation sheets from the supplied assets."""
import argparse
from hashlib import sha256
from math import atan2, pi, radians
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'excavation'))
from render import camera_scene, import_meshes, render, save

OUTPUT = Path(__file__).resolve().parents[2] / 'assets' / 'dance'
TVD_SHA256 = '51740e1952503dc56c32418e3a142585feb832f4dda528778fc1d91f72a05ba5'
SIZE = (240, 280)
COLS = 4


def box(name, location, size, color, glow=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = .48
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = glow
    obj.data.materials.append(mat)
    return obj


def stage(temp):
    scene = camera_scene()
    violet = (.14, .035, .34)
    green = (.53, .88, .12)
    box('Backdrop', (0, 2, 1.5), (10, .2, 5), (.061, .022, .15))
    box('Floor', (0, 0, -.12), (10, 8, .25), (.116, .050, .258))
    box('Platform', (0, -.42, .06), (5, 2.12, .15), violet)
    box('Platform edge', (0, -1.47, .09), (5, .04, .045), green, .9)
    for x in (-3.4, -3.0, 3.0, 3.4):
        box('Light column', (x, 1.83, 1.44), (.045, .05, 2.62), (.42, .17, .92), 1.35)
    for x in (-2.2, -1.1, 0, 1.1, 2.2):
        box('Floor seam', (x, -.43, .143), (.012, 2.05, .008), (.32, .145, .55), .3)
    for x in (-2.2, 2.2):
        box('Speaker case', (x, 1.23, .42), (.56, .38, .84), (.035, .023, .074))
        for z, radius in ((.28, .20), (.61, .128)):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=.04, location=(x, 1.02, z),
                                               rotation=(pi / 2, 0, 0))
            speaker = bpy.context.object
            speaker.data.materials.append(bpy.data.objects['Speaker case'].data.materials[0])
            box('Speaker lamp', (x, 1.002, z), (.022, .01, .022), green, 1.4)
    art = render(scene, temp, 'stage', 1060, 640, (0, .02, .97), (0, -7.6, 2.4), 7.75)
    save(art, OUTPUT, 'stage')


def actor(path):
    scene = camera_scene()
    scene.cycles.samples = 8
    meshes = import_meshes(path)
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    return scene, rig, meshes


def select_action(rig, name):
    clip = next(action for action in bpy.data.actions if action.name.startswith(name + '_'))
    rig.animation_data.action = clip
    return clip.frame_range


def point_bounds(meshes):
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for mesh in meshes:
        obj = mesh.evaluated_get(graph)
        points.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
    return [min(p[i] for p in points) for i in range(3)], [max(p[i] for p in points) for i in range(3)]


def sheet(scene, temp, name, count, pose, target, offset, scale):
    result = Image.new('RGBA', (SIZE[0] * COLS, SIZE[1] * ((count + COLS - 1) // COLS)))
    for i in range(count):
        pose(i)
        image = render(scene, temp, 'sprite', *SIZE, target, offset, scale)
        if image.getbbox() is None:
            raise RuntimeError(f'{name} frame {i} is blank')
        result.paste(image, ((i % COLS) * SIZE[0], (i // COLS) * SIZE[1]))
    save(result, OUTPUT, name)


def robot_path(sources, temp):
    archive = next(sources.glob('Blocky-Characters-FREE-Sample-*.zip'))
    with ZipFile(archive) as pack:
        name = next(name for name in pack.namelist() if '/GLB/' in '/' + name and name.endswith('robot.glb'))
        target = temp / Path(name).name
        target.write_bytes(pack.read(name))
    return target


def blocky(sources, temp):
    scene, rig, _ = actor(robot_path(sources, temp))
    for name, count in [('idle', 1), ('jump', 12), ('wave', 16), ('cheer', 12)]:
        start, end = select_action(rig, name)
        sheet(scene, temp, name, count, lambda i: scene.frame_set(round(start + (end - start) * i / max(1, count - 1))),
              (0, 0, 1.02), (2.7, -7.5, 1.1), 3.18)


def guest(sources, temp):
    scene, rig, meshes = actor(sources / 'ddr_inspired_-_robot_boy_animated.glb')
    start, end = select_action(rig, 'Dance')
    scene.frame_set(round(start))
    # The Sketchfab export has outlier accessories with broken skin transforms.
    outliers = {'Object_19', 'Object_25', 'Object_26', 'Object_28', 'Object_30', 'Object_31', 'Object_35', 'Object_37'}
    for obj in meshes:
        obj.hide_render = obj.name in outliers
    low, high = point_bounds([obj for obj in meshes if not obj.hide_render])
    height = high[2] - low[2]
    sheet(scene, temp, 'guest', 16, lambda i: scene.frame_set(round(start + (end - start) * i / 16)),
          (0, 0, (low[2] + high[2]) / 2), (height * .18, -height, height * .06), height * 1.24)


def rotations(values, order='XYZ'):
    return Euler(tuple(radians(values.get(axis.lower(), 0)) for axis in 'XYZ'), order).to_matrix()


def read_asf(path):
    bone_data, hierarchy = path.read_text().split(':bonedata', 1)[1].split(':hierarchy', 1)
    bones = {}
    for record in bone_data.split('begin')[1:]:
        fields = {parts[0]: parts[1:] for line in record.strip().splitlines()
                  if (parts := line.split())}
        axis = rotations(dict(zip('xyz', map(float, fields['axis'][:3]))), fields['axis'][3])
        bones[fields['name'][0]] = (Vector(tuple(map(float, fields['direction']))), axis, fields.get('dof', []))
    parents = {}
    for line in hierarchy.splitlines():
        fields = line.split()
        if len(fields) > 1:
            parents.update((child, fields[0]) for child in fields[1:])
    return bones, parents


def read_amc(path):
    frames = []
    for line in path.read_text().splitlines():
        fields = line.split()
        if not fields or line.startswith(('#', ':')):
            continue
        if fields[0].isdigit():
            frames.append({})
        else:
            frames[-1][fields[0]] = list(map(float, fields[1:]))
    return frames


def local_motions(bones, parents, frame):
    transforms = {'root': rotations(dict(zip('xyz', frame['root'][3:])))}

    def world(name):
        if name not in transforms:
            _, axis, dof = bones[name]
            motion = rotations(dict(zip((item[1:] for item in dof), frame.get(name, []))))
            transforms[name] = world(parents[name]) @ axis @ motion @ axis.inverted()
        return transforms[name]

    return {name: world(name) @ data[0] for name, data in bones.items()}, transforms['root']


def side_step(sources, temp, asf, amc):
    if sha256((sources / '05_11.tvd').read_bytes()).hexdigest() != TVD_SHA256:
        raise ValueError('05_11.tvd does not match CMU subject 05, trial 11')
    bones, parents = read_asf(asf)
    capture = read_amc(amc)
    # A short phrase from the recording keeps the four-count routine brisk.
    samples = capture[214:454:10]
    convert = Matrix.Rotation(pi / 2, 3, 'X')
    _, first = local_motions(bones, parents, samples[0])
    starting_front = convert @ first @ Vector((0, 0, 1))
    heading = atan2(starting_front.x, -starting_front.y)
    orient = Matrix.Rotation(-heading, 3, 'Z') @ convert
    scene, rig, _ = actor(robot_path(sources, temp))
    rig.animation_data.action = None
    prefix = 'mixamorig:'
    mapping = {
        'Spine': 'lowerback', 'Spine1': 'upperback', 'Spine2': 'thorax',
        'LeftArm': 'lhumerus', 'LeftForeArm': 'lradius', 'RightArm': 'rhumerus', 'RightForeArm': 'rradius',
        'LeftUpLeg': 'lfemur', 'LeftLeg': 'ltibia', 'LeftFoot': 'lfoot',
        'RightUpLeg': 'rfemur', 'RightLeg': 'rtibia', 'RightFoot': 'rfoot',
    }

    def pose(index):
        frame = samples[index]
        directions, rotation = local_motions(bones, parents, frame)
        forward = orient @ rotation @ Vector((0, 0, 1))
        hip = rig.pose.bones[prefix + 'Hips']
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)
        hip.rotation_mode = 'QUATERNION'
        axis = hip.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, 1))
        hip.rotation_quaternion = Quaternion(axis, atan2(forward.x, -forward.y))
        root_delta = orient @ (Vector(frame['root'][:3]) - Vector(samples[0]['root'][:3]))
        rig.location.x = max(-.42, min(.42, root_delta.x * .055))
        rig.location.z = max(-.04, min(.13, root_delta.z * .045)) + .06
        bpy.context.view_layer.update()
        for target, source in mapping.items():
            bone = rig.pose.bones[prefix + target]
            direction = orient @ directions[source]
            delta = bone.matrix.to_3x3().col[1].rotation_difference(direction)
            bone.matrix = (Matrix.Translation(bone.head) @ delta.to_matrix().to_4x4()
                           @ Matrix.Translation(-bone.head) @ bone.matrix)
            bpy.context.view_layer.update()

    sheet(scene, temp, 'side', len(samples), pose, (0, 0, 1.02), (2.7, -7.5, 1.1), 3.18)


def cover():
    alpha = Image.new('L', (160, 60))
    ImageDraw.Draw(alpha).ellipse((18, 17, 142, 43), fill=165)
    shadow = Image.new('RGBA', alpha.size, '#1b1037')
    shadow.putalpha(alpha.filter(ImageFilter.GaussianBlur(9)))
    save(shadow, OUTPUT, 'shadow')
    with Image.open(OUTPUT / 'stage.webp') as artwork, Image.open(OUTPUT / 'idle.webp') as idle:
        image = artwork.convert('RGBA').resize((530, 320), Image.Resampling.LANCZOS)
        robot = idle.crop((0, 0, *SIZE))
        robot.thumbnail((225, 260), Image.Resampling.LANCZOS)
        image.alpha_composite(robot, ((image.width - robot.width) // 2, 39))
        save(image, OUTPUT, 'cover')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--asf', type=Path, required=True)
    parser.add_argument('--amc', type=Path, required=True)
    parser.add_argument('--only', choices=['stage', 'guest', 'blocky', 'side', 'cover'])
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='codebuddy-dance-') as folder:
        temp = Path(folder)
        if args.only in (None, 'stage'):
            stage(temp)
        if args.only in (None, 'blocky'):
            blocky(args.sources, temp)
        if args.only in (None, 'guest'):
            guest(args.sources, temp)
        if args.only in (None, 'side'):
            side_step(args.sources, temp, args.asf, args.amc)
        if args.only in (None, 'cover'):
            cover()


if __name__ == '__main__':
    main()
