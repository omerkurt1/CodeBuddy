"""Bake CMU dance clips for Buddy or the rigged Mixamo X Bot."""
import argparse
from math import atan2, pi, cos, sin, exp
from pathlib import Path
from random import Random
from struct import pack
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import runpy
import wave

import bpy
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

legacy = runpy.run_path(str(Path(__file__).with_name('render.py')))
camera_scene, render, box, read_asf, read_amc, local_motions = (
    legacy[name] for name in ('camera_scene', 'render', 'box', 'read_asf', 'read_amc', 'local_motions')
)
OUT = legacy['OUTPUT']
SIZE = (384, 384)
FRAMES = 28
CLIPS = {'intro': (3, 618, 845), 'footwork': (4, 745, 970), 'finish': (10, 510, 745)}
LIMBS = {
    'spine_01': 'lowerback', 'spine_02': 'upperback', 'spine_03': 'thorax', 'neck_01': 'lowerneck',
    'upperarm_l': 'lhumerus', 'lowerarm_l': 'lradius', 'hand_l': 'lhand',
    'upperarm_r': 'rhumerus', 'lowerarm_r': 'rradius', 'hand_r': 'rhand',
    'thigh_l': 'lfemur', 'calf_l': 'ltibia', 'foot_l': 'lfoot',
    'thigh_r': 'rfemur', 'calf_r': 'rtibia', 'foot_r': 'rfoot',
}


def save(image, output, name):
    # Metro watches the asset directory and must only see complete images.
    temporary = output / f'.{name}.tmp'
    image.save(temporary, 'WEBP', quality=94 if name.startswith(('buddy-', 'xbot-')) else 89, method=6)
    temporary.replace(output / f'{name}.webp')


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = .67
    return mat


def buddy(archive, temp):
    scene = camera_scene()
    scene.cycles.samples = 12
    with ZipFile(archive) as assets:
        gltf = next(name for name in assets.namelist() if name.endswith('/Superhero_Male_FullBody.gltf'))
        folder = gltf.rsplit('/', 1)[0] + '/'
        for name in assets.namelist():
            if name.startswith(folder) and not name.endswith('/'):
                (temp / Path(name).name).write_bytes(assets.read(name))
    bpy.ops.import_scene.gltf(filepath=str(temp / Path(gltf).name))
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    body = next(obj for obj in scene.objects if obj.type == 'MESH' and obj.name.lower().startswith('superhero'))
    rig.animation_data_clear()
    bpy.context.view_layer.update()
    coords = [body.matrix_world @ vertex.co for vertex in body.data.vertices]
    height = max(v.z for v in coords)
    if not 1 < height < 3:
        raise ValueError(f'Unexpected Buddy scale: {height}')
    for name, rgb in [('Coral jersey', (.93, .12, .06)), ('Ink joggers', (.026, .042, .08)),
                      ('Lime sneakers', (.66, .94, .12)), ('Jersey cuffs', (.95, .65, .30)),
                      ('Buzz cut', (.042, .021, .031)), ('Soles', (.80, .86, .88))]:
        body.data.materials.append(material(name, rgb))
    for face in body.data.polygons:
        pos = sum((coords[i] for i in face.vertices), Vector()) / len(face.vertices) / height
        x, z = abs(pos.x), pos.z
        if z < .026:
            face.material_index = 6
        elif z < .077:
            face.material_index = 3
        elif z < .54 and x < .24:
            face.material_index = 2
        elif z < .826 and x < .23:
            face.material_index = 1
        elif .68 < z < .84 and .23 <= x < .283:
            face.material_index = 4
        elif z > .963:
            face.material_index = 5
    cap_material = material('Lime cap', (.39, .69, .045))
    for pos, radii in (((0, 0, .995), (.066, .073, .039)),
                       ((0, -.064, .978), (.064, .068, .008))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=tuple(v * height for v in pos))
        cap = bpy.context.object
        cap.scale = tuple(v * height for v in radii)
        cap.data.materials.append(cap_material)
        for polygon in cap.data.polygons:
            polygon.use_smooth = True
        bpy.context.view_layer.update()
        matrix = cap.matrix_world.copy()
        cap.parent, cap.parent_type, cap.parent_bone = rig, 'BONE', 'Head'
        bpy.context.view_layer.update()
        cap.matrix_world = matrix
    return scene, rig, body, height


def xbot(path):
    scene = camera_scene()
    scene.cycles.samples = 10
    bpy.ops.import_scene.fbx(filepath=str(path))
    rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
    rig.animation_data_clear()
    body = next(obj for obj in scene.objects if obj.name.startswith('Beta_Surface'))
    joints = next(obj for obj in scene.objects if obj.name.startswith('Beta_Joints'))
    body.data.materials[0] = material('Ceramic mint shell', (.12, .70, .63))
    joints.data.materials[0] = material('Graphite joints', (.031, .037, .075))
    body.data.materials.append(material('Amber panel', (.95, .35, .045)))
    bpy.context.view_layer.update()
    coords = [body.matrix_world @ vertex.co for vertex in body.data.vertices]
    height = max(pos.z for pos in coords)
    for face in body.data.polygons:
        center = sum((coords[i] for i in face.vertices), Vector()) / len(face.vertices)
        if .385 < center.z / height < .45 or .05 < center.z / height < .079:
            face.material_index = 1
    for mat in (*body.data.materials, *joints.data.materials):
        shader = mat.node_tree.nodes['Principled BSDF']
        shader.inputs['Metallic'].default_value = .27
        shader.inputs['Roughness'].default_value = .34
    return scene, rig, [body, joints], height


def bake(archive, capture, temp, robot=None):
    if robot:
        scene, rig, meshes, height = xbot(robot)
        names = (
            'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftArm', 'LeftForeArm', 'LeftHand',
            'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot',
            'RightUpLeg', 'RightLeg', 'RightFoot',
        )
        limbs = {'mixamorig:' + name: source for name, source in zip(names, LIMBS.values(), strict=True)}
        root_name = 'mixamorig:Hips'
        prefix = 'xbot'
    else:
        scene, rig, body, height = buddy(archive, temp)
        meshes = [body]
        limbs, root_name, prefix = LIMBS, 'pelvis', 'buddy'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    bones, parents = read_asf(capture / '85.asf')
    to_world = Matrix.Rotation(pi / 2, 3, 'X')
    to_rig = rig.matrix_world.to_3x3().inverted()
    pelvis = rig.pose.bones[root_name]
    assert all(name in rig.pose.bones for name in limbs)

    def sprite():
        return render(scene, temp, 'frame', *SIZE, (0, 0, height * .56), (.12, -6, .45), height * 1.37)

    def pose(frame, orient, root_start, blend=1):
        directions, rotation = local_motions(bones, parents, frame)
        rig.location = (0, 0, 0)
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()
        facing = orient @ rotation @ Vector((0, 0, 1))
        yaw = atan2(facing.x, -facing.y)
        rotation = to_rig @ Matrix.Rotation(yaw, 3, 'Z') @ to_rig.inverted()
        pelvis.matrix = (Matrix.Translation(pelvis.head) @ rotation.to_4x4()
                         @ Matrix.Translation(-pelvis.head) @ pelvis.matrix)
        bpy.context.view_layer.update()
        for target, source in limbs.items():
            bone = rig.pose.bones[target]
            delta = bone.matrix.to_3x3().col[1].rotation_difference(to_rig @ orient @ directions[source])
            bone.matrix = (Matrix.Translation(bone.head) @ delta.to_matrix().to_4x4()
                           @ Matrix.Translation(-bone.head) @ bone.matrix)
            bpy.context.view_layer.update()
        for bone in rig.pose.bones:
            natural = idle_pose.get(bone.name)
            if natural is not None and blend < 1:
                bone.rotation_mode = 'QUATERNION'
                bone.rotation_quaternion = natural.slerp(bone.matrix_basis.to_quaternion(), blend)
        shift = orient @ (Vector(frame['root'][:3]) - root_start)
        rig.location.x = .45 * sin(shift.x * .12) * blend
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        objects = [mesh.evaluated_get(graph) for mesh in meshes]
        floor = min((obj.matrix_world @ v.co).z for obj in objects for v in obj.data.vertices)
        rig.location.z = -floor
        bpy.context.view_layer.update()

    def setup(trial, start):
        frames = read_amc(capture / f'85_{trial:02}.amc')
        _, first = local_motions(bones, parents, frames[start])
        front = to_world @ first @ Vector((0, 0, 1))
        orient = Matrix.Rotation(-atan2(front.x, -front.y), 3, 'Z') @ to_world
        return frames, orient, Vector(frames[start]['root'][:3])

    idle_pose = {}
    frames, orient, root = setup(3, 570)
    pose(frames[570], orient, root)
    idle_pose = {bone.name: bone.matrix_basis.to_quaternion() for bone in rig.pose.bones}
    idle = sprite()
    save(idle, OUT, prefix + '-idle')
    for name, (trial, start, stop) in CLIPS.items():
        frames, orient, root = setup(trial, start)
        count = FRAMES
        sheet = Image.new('RGBA', (SIZE[0] * 4, SIZE[1] * ((count + 3) // 4)))
        _, final_rotation = local_motions(bones, parents, frames[stop])
        final_front = orient @ final_rotation @ Vector((0, 0, 1))
        final_yaw = atan2(final_front.x, -final_front.y)
        for i in range(count):
            fraction = i / (count - 1)
            blend_out = (1 - fraction) * 5 if robot or name != 'finish' else 1
            blend = min(1, fraction * 5, blend_out)
            turn = max(0, (fraction - .7) / .3) if name == 'finish' else 0
            facing = Matrix.Rotation(-final_yaw * turn, 3, 'Z') @ orient
            pose(frames[round(start + (stop - start) * fraction)], facing, root, blend)
            art = sprite()
            assert art.getbbox(), f'{name} frame {i} is blank'
            sheet.paste(art, ((i % 4) * SIZE[0], (i // 4) * SIZE[1]))
            if robot and i == count // 2:
                thumbnail = art.crop(art.getbbox())
                thumbnail.thumbnail((160, 160), Image.Resampling.LANCZOS)
                save(thumbnail, OUT, f'xbot-card-{name}')
        save(sheet, OUT, prefix + '-' + name)
    return idle


def court(temp, idle):
    scene = camera_scene()
    box('Night court wall', (0, 1.6, 1.5), (12, .25, 4.6), (.021, .056, .105))
    box('Court floor', (0, 0, -.12), (12, 8, .24), (.047, .12, .19))
    box('Dance mat', (0, -.52, .012), (5.7, 2.8, .034), (.28, .055, .027))
    for x in (-2.77, 2.77):
        box('Sideline', (x, -.52, .034), (.034, 2.65, .009), (.83, .26, .10), .42)
    for y in (-1.83, .79):
        box('End line', (0, y, .034), (5.55, .035, .009), (.83, .26, .10), .42)
    for x in (-3.47, 3.47):
        box('Speaker column', (x, .66, .6), (.59, .5, 1.18), (.024, .025, .038))
        for z in (.37, .86):
            bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=.19 if z < .4 else .13, depth=.07,
                                               location=(x, .393, z), rotation=(pi / 2, 0, 0))
            bpy.context.object.data.materials.append(material('Speaker rim', (.34, .42, .49)))
    for z in (.56, .73, 2.3):
        box('Wall stripe', (0, 1.455, z), (9, .025, .026), (.22, .51, .68), .35)
    stage = render(scene, temp, 'court', 1060, 640, (0, 0, 1.10), (.15, -7.6, 2.75), 8.3)
    save(stage, OUT, 'court')
    cover = stage.resize((530, 320), Image.Resampling.LANCZOS)
    cover.alpha_composite(idle.resize((244, 244), Image.Resampling.LANCZOS), (143, 41))
    save(cover, OUT, 'cover')
    shadow = Image.new('RGBA', (160, 50), (14, 10, 15, 0))
    alpha = Image.new('L', shadow.size)
    ImageDraw.Draw(alpha).ellipse((16, 13, 144, 39), fill=160)
    shadow.putalpha(alpha.filter(ImageFilter.GaussianBlur(8)))
    save(shadow, OUT, 'shadow')


def groove():
    rate = 16_000
    rng = Random(85)
    samples = bytearray()
    for i in range(rate * 5):  # Eight beats at 96 BPM.
        t = i / rate
        beat = int(t / .625)
        phase = t % .625
        eighth = phase % .3125
        noise = rng.uniform(-1, 1)
        kick = .46 * sin(2 * pi * (48 * phase + 3 * (1 - exp(-45 * phase)))) * exp(-18 * phase)
        snare = noise * .24 * exp(-32 * phase) if beat % 2 else 0
        hat = noise * .07 * exp(-76 * eighth)
        bass = .15 * sin(2 * pi * (55 if beat < 4 else 65.4) * phase) * exp(-6 * phase)
        samples.extend(pack('<h', int((kick + snare + hat + bass) * 27_000)))
    with wave.open(str(OUT / 'groove.wav'), 'wb') as audio:
        audio.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        audio.writeframes(samples)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, default=Path.home() / 'Downloads' / 'Universal Base Characters[Standard].zip')
    parser.add_argument('--xbot', type=Path, help='Mixamo X Bot FBX with the skinned humanoid')
    parser.add_argument('--capture', type=Path, required=True, help='Folder containing CMU 85.asf and 85_03/04/10.amc')
    args = parser.parse_args()
    with TemporaryDirectory() as folder:
        temp = Path(folder)
        idle = bake(args.archive, args.capture, temp, args.xbot)
        if args.xbot:
            with Image.open(OUT / 'stage.webp') as stage:
                cover = stage.convert('RGBA').resize((530, 320), Image.Resampling.LANCZOS)
            cover.alpha_composite(idle.resize((270, 270), Image.Resampling.LANCZOS), (130, 18))
            save(cover, OUT, 'xbot-cover')
        else:
            court(temp, idle)
            groove()
