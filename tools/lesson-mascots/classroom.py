"""Render the classroom props from the supplied Hatty and Quaternius assets."""
import argparse
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from mathutils import Matrix, Vector
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
RENDER = runpy.run_path(str(ROOT / 'tools' / 'excavation' / 'render.py'))
OUT = ROOT / 'assets' / 'lesson-classroom'
SCHOOL = 'School Pieces (Seperated)/'


def append(archive, temp, name):
    path = temp / Path(name).name
    path.write_bytes(archive.read(SCHOOL + name))
    with bpy.data.libraries.load(str(path), link=False) as (source, target):
        target.objects = source.objects
    meshes = [obj for obj in target.objects if obj and obj.type == 'MESH']
    for obj in meshes:
        bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    return meshes


def bounds(meshes):
    points = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
    return [Vector(tuple(op(point[i] for point in points) for i in range(3))) for op in (min, max)]


def place(meshes, width, origin, height_factor=1):
    low, high = bounds(meshes)
    center = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    scale = width / (high.x - low.x)
    transform = Matrix.Translation(origin) @ Matrix.Diagonal((scale, scale, scale * height_factor, 1))
    transform @= Matrix.Translation(-center)
    for obj in meshes:
        matrix = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = transform @ matrix
    bpy.context.view_layer.update()
    return bounds(meshes)


def widen_slate(image):
    width, height = image.size
    source_x = [0, round(width * .096), round(width * .912), width]
    source_y = [0, round(height * .219), round(height * .704), height]
    target_x = [0, round(width * .042), round(width * .958), width]
    target_y = [0, round(height * .066), round(height * .904), height]
    board = Image.new('RGBA', image.size)
    for row in range(3):
        for column in range(3):
            tile = image.crop((source_x[column], source_y[row], source_x[column + 1], source_y[row + 1]))
            tile = tile.resize((target_x[column + 1] - target_x[column], target_y[row + 1] - target_y[row]),
                               Image.Resampling.LANCZOS)
            if column == row == 1:
                tile = ImageEnhance.Brightness(tile).enhance(.63)
            board.paste(tile, (target_x[column], target_y[row]))
    return board


def art(scene, temp, name, meshes, size, offset, scale):
    low, high = bounds(meshes)
    image = RENDER['render'](scene, temp, name, *size, (low + high) / 2, offset, scale)
    visible = image.getchannel('A').getbbox()
    if not visible:
        raise ValueError(f'Empty render: {name}')
    image = image.crop(visible)
    if name == 'blackboard':
        image = widen_slate(image)
    image.save(OUT / f'{name}.webp', 'WEBP', quality=92, method=5)


def scene():
    value = RENDER['camera_scene']()
    value.render.threads_mode = 'FIXED'
    value.render.threads = 8
    value.cycles.samples = 24
    return value


def bake(school, bin_path, temp):
    OUT.mkdir(parents=True, exist_ok=True)
    with ZipFile(school) as archive:
        board_scene = scene()
        board = append(archive, temp, 'Chalkboard/chalkboard_clean.blend')
        place(board, 5.5, (0, 0, 0), height_factor=.69)
        art(board_scene, temp, 'blackboard', board, (1550, 990), (0, -14, 0), 5.85)

        desk_scene = scene()
        desk = append(archive, temp, 'Desks/Teachers_Desk.blend')
        _, surface = place(desk, 3.9, (0, 0, 0))
        books = append(archive, temp, 'Set Pieces/Book_Stack.blend')
        place(books, .72, (-1.08, -.10, surface.z - .025))
        eraser = append(archive, temp, 'Set Pieces/Eraser.blend')
        place(eraser, .35, (.81, -.22, surface.z - .025))
        art(desk_scene, temp, 'teachers-desk', [*desk, *books, *eraser], (820, 590), (3, -11, 2.9), 4.3)

    bin_scene = scene()
    bin_mesh = RENDER['import_meshes'](bin_path)
    place(bin_mesh, .82, (0, 0, 0))
    art(bin_scene, temp, 'trashcan', bin_mesh, (450, 520), (2, -6, 2.4), 1.48)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('school', type=Path)
    parser.add_argument('trashcan', type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as folder:
        bake(args.school, args.trashcan, Path(folder))
