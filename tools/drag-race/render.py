"""Bake the supplied Quaternius car and Kenney track, car and particle art."""
import argparse
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(ROOT / 'tools' / 'playground' / 'render.py'))
setup, model, block, render, load, place = (helper[key] for key in ('standard_scene', 'model', 'block', 'render', 'load', 'place'))


def render_art(downloads, tmp, out):
    def unpack(name, target):
        with ZipFile(downloads / name) as archive:
            archive.extractall(target)
        return target

    tracks = unpack('kenney_racing-kit.zip', tmp / 'tracks')
    cars = unpack('kenney_car-kit (1).zip', tmp / 'cars')
    particles = unpack('kenney_particle-pack.zip', tmp / 'particles')
    scene = setup(15)
    block('Sky', (0, 17, 5), (40, .3, 18), (.052, .112, .177))
    block('Infield', (0, 2, -.26), (46, 25, .35), (.105, .14, .15))
    model(tracks, 'roadStraightLong.glb', 'Straight', (0, 0, -.15), (32, 7.3, .22), 0)
    block('Asphalt', (0, 0, .03), (36, 6.2, .18), (.09, .108, .14))
    block('Near line', (0, -2.69, .125), (38, .064, .013), (.68, .75, .79))
    block('Far line', (0, 2.65, .125), (38, .044, .013), (.68, .75, .79))
    block('Pit apron', (0, 4, .06), (40, 2.2, .18), (.23, .25, .27))
    for i in range(-6, 7):
        x = 2.45 * i
        block('Lane divider', (x, 0, .129), (.95, .068, .017), (.87, .64, .25))
        if abs(i) <= 4:
            model(tracks, 'barrierWall.glb', 'Paddock wall', (x, 3.05, .12), (2.43, .28, .55))
    for x, item in [(-8.6, 'grandStandCovered.glb'), (-4.3, 'pitsGarage.glb'), (0, 'pitsGarage.glb'), (4.3, 'pitsGarage.glb'), (8.6, 'grandStandAwning.glb')]:
        model(tracks, item, item, (x, 6.8, .1), (4.32, 2.3, 2.7))
    for x in (-7.6, 7.6):
        model(tracks, 'lightPostLarge.glb', 'Lamp tower', (x, 5.35, .1), (.62, .65, 4.4))
    model(tracks, 'bannerTowerRed.glb', 'Race pennant', (-2.9, 5.5, .1), (.45, .6, 2.9))
    render(scene, tmp, 'track', 1680, 780, (0, 0, 1.32), (0, -12, 4.8), 18).convert('RGB').save(out / 'track.webp', 'WEBP', quality=93)

    for key, path, tint in [
        ('player', downloads / 'Sports Car by Quaternius - 1mkmFkAz5v.glb', (.99, .44, .044, 1)),
        ('rival', next(cars.rglob('hatchback-sports.glb')), (.06, .37, .78, 1)),
    ]:
        scene = setup(20)
        scene.world.node_tree.nodes['Background'].inputs[1].default_value = .72
        objects = load(path)
        lo, hi = helper['room']['bounds'](objects)
        spans = hi - lo
        along_x = spans.x >= spans.y
        dimensions = (4.5, 1.82, 1.48) if along_x else (1.82, 4.5, 1.48)
        place(objects, key, (0, 0, 0), dimensions, 0 if along_x else 90)
        if key == 'player':
            body = bpy.data.materials.get('White')
            body.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = tint
        image = render(scene, tmp, key, 1050, 525, (0, 0, .76), (0, -12, 3.1), 5.55)
        image.crop(image.getbbox()).save(out / (key + '.webp'), 'WEBP', lossless=True, method=4)

    with Image.open(particles / 'PNG (Transparent)' / 'flame_05.png') as asset:
        flame = asset.convert('RGBA').rotate(90, expand=True)
        flame.crop(flame.getbbox()).save(out / 'nitro.webp', 'WEBP', lossless=True)
    with Image.open(particles / 'PNG (Transparent)' / 'smoke_06.png') as asset:
        asset.save(out / 'smoke.webp', 'WEBP', lossless=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', type=Path)
    out = ROOT / 'assets' / 'drag-race'
    out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as directory:
        render_art(parser.parse_args().downloads, Path(directory), out)
