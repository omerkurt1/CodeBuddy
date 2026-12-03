"""Render four Pixor hover bike colors and the Quaternius arena perimeter."""
import argparse
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(ROOT / 'tools' / 'playground' / 'render.py'))
setup, model, block, render, load = (helper[key] for key in ('standard_scene', 'model', 'block', 'render', 'load'))
OUT = ROOT / 'assets' / 'iz-arena'
COLORS = {
    'player': (.018, .82, 1), 'amber': (1, .42, .03),
    'pink': (1, .068, .38), 'lime': (.43, .92, .09),
}


def bake(downloads, temp):
    archive = downloads / 'Modular SciFi MegaKit[Standard].zip'
    forest = temp / 'station'
    if archive.is_file():
        with ZipFile(archive) as kit:
            kit.extractall(forest)
    scene = setup(12)
    block('Deck', (0, 0, -.32), (26, 20, .5), (.028, .041, .08))
    block('Playing surface', (0, 0, -.051), (21.85, 16.4, .1), (.032, .049, .098))
    for y in (-8.35, 8.35):
        block('Long rail', (0, y, .1), (23.05, .4, .31), (.11, .17, .29))
        for x in (-9.4, -6.3, -3.15, 0, 3.15, 6.3, 9.4):
            if forest.exists():
                model(forest, 'BottomMetal_Straight.gltf', 'Metal rail', (x, y, .05), (3.02, .43, .36))
            block('Running light', (x, y * .986, .32), (.46, .095, .045), (.28, .51, .82))
    for x in (-11.1, 11.1):
        block('Side rail', (x, 0, .1), (.48, 16.95, .3), (.11, .17, .29))
        for y in (-6, -2, 2, 6):
            if forest.exists():
                model(forest, 'Prop_Light_Floor.gltf', 'Floor light', (x, y, .2), (.26, .72, .11))
    image = render(scene, temp, 'deck', 1440, 1080, (0, 0, 0), (0, 0, 24), 24)
    image.convert('RGB').save(OUT / 'deck.webp', 'WEBP', quality=91, method=4)

    for name, rgb in COLORS.items():
        scene = setup(14)
        parts = load(downloads / 'pixor-library-hover-bike.glb')
        for part in parts:
            if 'stand' in part.name.lower():
                part.hide_render = True
        hull = bpy.data.materials['Teal paint'].node_tree.nodes.get('Principled BSDF')
        hull.inputs['Base Color'].default_value = (*rgb, 1)
        lamp = bpy.data.materials['Thruster'].node_tree.nodes.get('Principled BSDF')
        lamp.inputs['Base Color'].default_value = (*rgb, 1)
        lamp.inputs['Emission Color'].default_value = (*rgb, 1)
        lamp.inputs['Emission Strength'].default_value = 1.8
        coords = [part.matrix_world @ Vector(point) for part in parts if part.type == 'MESH' and not part.hide_render for point in part.bound_box]
        low = Vector(min(p[i] for p in coords) for i in range(3))
        high = Vector(max(p[i] for p in coords) for i in range(3))
        center = (low + high) / 2
        span = high - low
        image = render(scene, temp, name, 560, 560, center, (0, 0, 8), max(span.x, span.y) * 1.16)
        if span.x > span.y:
            image = image.rotate(90)
        image.save(OUT / (name + '.webp'), 'WEBP', lossless=True, method=4)

    archive = downloads / 'kenney_particle-pack.zip'
    if archive.is_file():
        with ZipFile(archive) as pack, pack.open('PNG (Transparent)/spark_01.png') as sprite:
            image = Image.open(sprite).convert('RGBA')
            image.crop(image.getbbox()).save(OUT / 'spark.webp', 'WEBP', lossless=True)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('downloads', type=Path)
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as directory:
        bake(args.parse_args().downloads, Path(directory))
