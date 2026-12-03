"""Bake fixed top-down mini golf boards from the supplied Kenney and KayKit ZIPs."""
import argparse
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(ROOT / 'tools' / 'playground' / 'render.py'))
scene_setup, model, block, render = (helper[key] for key in ('standard_scene', 'model', 'block', 'render'))
OUT = ROOT / 'assets' / 'golf'


def board(layout, golf, forest, temp):
    scene = scene_setup(15)
    scene.view_settings.look = 'AgX - Medium High Contrast'
    block('Forest floor', (0, 0, -.42), (9, 11, .34), (.058, .157, .125))
    block('Course timber', (0, 0, -.15), (7.08, 8.75, .48), (.47, .32, .16))
    model(golf, 'block.glb', 'Course turf', (0, 0, -.09), (6.77, 8.32, .19))
    for i in range(8):
        block('Mown turf', (0, (i - 3.5) * 1.04, .112), (6.76, 1.04, .012),
              (.102, .405, .233) if i % 2 else (.12, .438, .25))
    for x, y, name, sizes, angle in [
        (.28, 2.3, 'Tree_1_A_Color1.gltf', (.88, .92, 1.55), 11),
        (7.73, 2.65, 'Tree_1_A_Color1.gltf', (1.03, 1.12, 1.8), 83),
        (.28, 6.45, 'Bush_1_A_Color1.gltf', (.8, 1.05, .63), 15),
        (7.7, 6.55, 'Tree_1_A_Color1.gltf', (1.05, 1.12, 1.77), 22),
        (7.79, 8.86, 'Rock_1_A_Color1.gltf', (.62, .68, .56), 47),
        (.28, 8.72, 'Rock_1_A_Color1.gltf', (.8, .71, .45), -12),
        (5.83, .38, 'Bush_1_A_Color1.gltf', (.92, .58, .34), 65),
        (2.25, 9.61, 'Bush_1_A_Color1.gltf', (1.12, .65, .42), -22),
    ]:
        model(forest, name, name, (x - 4, 5 - y, -.24), sizes, angle)
    for x0, y0, x1, y1 in layout['walls']:
        model(golf, 'wall-left.glb', 'Bumper', ((x0 + x1) / 2 - 4, 5 - (y0 + y1) / 2, .12),
              (x1 - x0, y1 - y0, .32))
        block('Bumper cap', ((x0 + x1) / 2 - 4, 5 - (y0 + y1) / 2, .32),
              (x1 - x0, y1 - y0, .15), (.34, .51, .43))
    hole_x, hole_y = layout['hole']
    model(golf, 'flag-red.glb', 'Flag', (hole_x - 4 + .24, 5 - hole_y + .42, .12), (.49, .32, .72), -20)
    # The visible cup is placed by the game at the same coordinates as its collision circle.
    image = render(scene, temp, layout['id'], 1200, 1500, (0, 0, 0), (0, 0, 16), 10)
    image.convert('RGB').save(OUT / (layout['id'] + '.webp'), 'WEBP', quality=91, method=4)


def bake(downloads, temp):
    golf, forest = temp / 'golf', temp / 'forest'
    for output, filename in [(golf, 'kenney_minigolf-kit.zip'), (forest, 'KayKit_Forest_Nature_Pack_1.0_FREE.zip')]:
        with ZipFile(downloads / filename) as source:
            source.extractall(output)
    for layout in json.loads((OUT / 'courses.json').read_text(encoding='utf-8')):
        board(layout, golf, forest, temp)
    scene = scene_setup(18)
    model(golf, 'ball-red.glb', 'Ball', (0, 0, 0), (1, 1, 1))
    image = render(scene, temp, 'ball', 640, 640, (0, 0, .5), (0, -1, 6), 1.27)
    image.save(OUT / 'ball.webp', 'WEBP', lossless=True, method=4)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('downloads', type=Path)
    with TemporaryDirectory() as temp:
        bake(args.parse_args().downloads, Path(temp))
