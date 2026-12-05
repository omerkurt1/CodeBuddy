"""Pack the supplied RGS_Dev arena art and preserve the entire silhouette of each pose."""
from io import BytesIO
from pathlib import Path
from sys import argv
from zipfile import ZipFile

from PIL import Image, ImageDraw, ImageOps

ROOT = 'Stick Figure Character Sprites 2D/'
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'cizgi-arenasi'
CROP = (72, 110, 440, 426)
WIDTH, HEIGHT, COLS = 224, 192, 8


def frames(folder, prefix, name, indices):
    return [f'{folder} sprites/{prefix}_{name}_{index:04}.png' for index in indices]


def pack(archive):
    def read(member):
        return Image.open(BytesIO(archive.read(ROOT + member))).convert('RGBA')

    def side_kick(phase):
        # Keep the supplied upper body and align the new leg to a horizontal strike.
        pose = read('Fighter sprites/fighter_combo_0070.png')
        pose.paste((0, 0, 0, 0), (281, 303, 396, 420))
        pose.paste((0, 0, 0, 0), (266, 327, 281, 420))
        pose.paste((0, 0, 0, 0), (180, 341, 396, 420))

        scale = 4
        detail = Image.new('RGBA', (pose.width * scale, pose.height * scale))
        draw = ImageDraw.Draw(detail)

        def scaled(points):
            return [(round(x * scale), round(y * scale)) for x, y in points]

        def stroke(points):
            draw.line(scaled(points), fill='black', width=7 * scale, joint='curve')
            for x, y in points:
                draw.ellipse(scaled([(x - 3.5, y - 3.5), (x + 3.5, y + 3.5)]), fill='black')

        stroke([(250, 339), (239, 356), (227, 376)])
        if phase == 'in':
            stroke([(252, 340), (282, 326), (292, 342)])
        else:
            stroke([(249, 339), (340, 339)])
            stroke([(340, 339), (344, 334)])
        if phase == 'trail':
            # The crescent follows the heel, like the supplied high-kick smear.
            def curve(points):
                return [
                    tuple(sum(weight * point[axis] for weight, point in zip(
                        ((1 - t)**3, 3*t*(1 - t)**2, 3*t*t*(1 - t), t**3), points
                    )) for axis in (0, 1))
                    for t in (step / 24 for step in range(25))
                ]

            outer = curve([(345, 336), (349, 350), (321, 372), (282, 367)])
            inner = curve([(282, 367), (311, 361), (332, 350), (345, 336)])
            draw.polygon(scaled(outer + inner), fill='black')

        return Image.alpha_composite(pose, detail.resize(pose.size, Image.Resampling.LANCZOS))

    def sheet(sources, name, color=None):
        atlas = Image.new('RGBA', (WIDTH * COLS, HEIGHT * ((len(sources) + COLS - 1) // COLS)))
        for i, path in enumerate(sources):
            art = side_kick(path.removeprefix('side-kick-')) if path.startswith('side-kick-') else read(path)
            left, top, right, bottom = art.getchannel('A').getbbox()
            if left < CROP[0] or top < CROP[1] or right > CROP[2] or bottom > CROP[3]:
                raise ValueError(f'{path} would be clipped by the atlas crop')
            art = art.crop(CROP).resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
            if color:
                tinted = ImageOps.colorize(ImageOps.grayscale(art), '#121f34', color).convert('RGBA')
                tinted.putalpha(art.getchannel('A'))
                art = tinted
            atlas.paste(art, ((i % COLS) * WIDTH, (i // COLS) * HEIGHT))
        atlas.save(OUT / f'{name}.webp', lossless=True, method=5)

    clips = [('Idle', range(1, 9)), ('run', range(17, 25)), ('combo', [67, 68, 64, 65, 66, 67]),
             ('combo', [67, 68, 69, 70, 71, 72]), ('dash', range(33, 39)), ('hit', range(48, 52)),
             ('death', range(52, 62))]
    base = [file for clip, indices in clips for file in frames('Fighter', 'fighter', clip, indices)]
    alternate = (frames('Fighter', 'fighter', 'combo', [74, 75, 65, 64, 66, 67])
                 + frames('Fighter', 'fighter', 'combo', [71])
                 + ['side-kick-in', 'side-kick-out', 'side-kick-trail', 'side-kick-in']
                 + frames('Fighter', 'fighter', 'combo', [72, 67])
                 + frames('Fighter', 'fighter', 'combo', [73, 78, 79, 80, 81, 82]))
    sheet(base + alternate, 'fighter')
    for name, color in [('bot', '#f79383'), ('bot-yard', '#acd681'), ('bot-ruins', '#9ebcff')]:
        sheet(base, name, color)
    sword = [65, 66, 67, 67, 68, 69, 68, 69, 70, 70, 71, 72, 71, 72, 73, 73, 74, 75]
    equipped = [('Idle', range(1, 9)), ('run', range(17, 25)), ('dash', range(33, 39)),
                ('hit', range(48, 52)), ('death', range(52, 62))]
    sheet(frames('Sword', 'sword', 'combo', sword)
          + [file for clip, indices in equipped for file in frames('Sword', 'sword', clip, indices)], 'sword')
    for name in ('building1', 'building3', 'rocks', 'tree1', 'tree2'):
        art = read(f'Extras/{name}.png')
        art.thumbnail((760, 540), Image.Resampling.LANCZOS)
        art.save(OUT / f'{name}.webp', quality=92)


if __name__ == '__main__':
    with ZipFile(argv[1]) as archive:
        pack(archive)
