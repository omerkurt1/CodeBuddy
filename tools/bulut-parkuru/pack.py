"""Pack Segel's PNG animation and Slurpcanon's background and tiles into WebP assets."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'bulut-parkuru'
PREFIX = '2DPlatformerCartoonPack/'


def load(archive, name):
    with archive.open(name) as data:
        return Image.open(data).convert('RGBA')


def pack_slide_art():
    gate = Image.new('RGBA', (192, 312))
    draw = ImageDraw.Draw(gate)
    draw.rounded_rectangle((147, 219, 164, 304), radius=4, fill='#5B727C', outline='#354756', width=4)
    draw.rounded_rectangle((134, 300, 179, 311), radius=4, fill='#354756')
    draw.rounded_rectangle((1, 1, 190, 238), radius=18, fill='#273B50', outline='#142A3D', width=5)
    draw.rounded_rectangle((11, 11, 180, 226), radius=11, fill='#425A75')
    draw.line((14, 198, 177, 198), fill='#172F45', width=5)
    draw.line((17, 218, 172, 218), fill='#FFBC59', width=14)
    for x in (45, 77, 109, 141):
        draw.line((x - 8, 225, x + 8, 211), fill='#233449', width=8)
    for y in (86, 132):
        draw.line((65, y, 96, y + 26, 127, y), fill='#FFE19B', width=13, joint='curve')
    for x in (26, 166):
        for y in (32, 176):
            draw.ellipse((x - 5, y - 5, x + 5, y + 5), fill='#BDD3E5')
    gate.save(OUT / 'gate.webp', 'WEBP', lossless=True)

    trail = Image.new('RGBA', (144, 48))
    draw = ImageDraw.Draw(trail)
    for x, y, w, h, alpha in [(52, 30, 82, 9, 205), (28, 19, 54, 6, 168), (7, 35, 39, 5, 124)]:
        draw.rounded_rectangle((x, y, x + w, y + h), radius=5, fill=(255, 248, 221, alpha))
    trail.save(OUT / 'slide-trail.webp', 'WEBP', lossless=True)


def pack(downloads):
    OUT.mkdir(parents=True, exist_ok=True)
    pack_slide_art()
    with ZipFile(downloads / 'fowl_animal_ducky.zip') as duck:
        paths = [path for path in duck.namelist() if '/NUDE/' in path and path.endswith('.png')]
        sequences = {
            'idle': '01-Idle/01-Idle/', 'run': '04-Run/', 'rise': '06-Jump/01-Jump_Up/',
            'fall': '06-Jump/02-Jump_Fall/', 'hurt': '07-Hurt/01-Hurt/',
        }
        frames = {tag: [load(duck, path) for path in sorted(paths) if folder in path] for tag, folder in sequences.items()}
        boxes = [image.getbbox() for segment in frames.values() for image in segment]
        crop = (min(box[0] for box in boxes), min(box[1] for box in boxes),
                max(box[2] for box in boxes), max(box[3] for box in boxes))
        width, height = crop[2] - crop[0], crop[3] - crop[1]
        sheet_width = 8
        count = sum(map(len, frames.values()))
        sheet_height = (count + sheet_width - 1) // sheet_width
        sheet = Image.new('RGBA', (width * sheet_width, height * sheet_height))
        index = 0
        clips = {}
        for tag, segment in frames.items():
            clips[tag] = [index, len(segment)]
            for image in segment:
                sheet.paste(image.crop(crop).transpose(Image.Transpose.FLIP_LEFT_RIGHT),
                            (index % sheet_width * width, index // sheet_width * height))
                index += 1
        sheet.save(OUT / 'ducky.webp', 'WEBP', lossless=True, method=4)
        frames['idle'][0].crop(crop).save(OUT / 'cover.webp', 'WEBP', lossless=True, method=4)
        feet = []
        for index in range(count):
            x = index % sheet_width * width
            y = index // sheet_width * height
            frame = sheet.crop((x, y, x + width, y + height))
            from_x = round(width * .19)
            to_x = round(width * .81)
            bounds = frame.crop((from_x, 0, to_x, height)).getbbox()
            feet.append(bounds[3] if bounds else height)
        (OUT / 'atlas.json').write_text(json.dumps({
            'width': width, 'height': height, 'columns': sheet_width, 'rows': sheet_height, 'clips': clips, 'feet': feet,
        }), encoding='utf-8')

    with ZipFile(downloads / '2DPlatformerCartoonPack.zip') as world:
        pieces = {
            'forest': 'Backgrounds/Templates/Rainforest_Clear.png',
            'winterSky': 'Backgrounds/Templates/Landscape1_StarryNight.png',
            'snowLeft': 'Tiles/Winter/Plateform4_Left.png',
            'snowTurf': 'Tiles/Winter/Plateform4_Center.png',
            'snowRight': 'Tiles/Winter/Plateform4_Right.png',
            'crate': 'Obstacles/CratesAndBarrels/Plan de travail 2.png',
            'stomper': 'Obstacles/Stompers/Stomper1_Square.png',
            'sky': 'Backgrounds/Parts/Landscape1/Color_Day.png',
            'clouds': 'Backgrounds/Parts/Landscape1/Clouds1_Day.png',
            'hills': 'Backgrounds/Parts/Landscape1/Hills3_Day.png',
            'left': 'Tiles/Spring/Plateform4_Left.png',
            'turf': 'Tiles/Spring/Plateform4_Center.png',
            'right': 'Tiles/Spring/Plateform4_Right.png',
            'rock': 'Obstacles/Rocks/Rock1_Medium.png',
            'barrel': 'Obstacles/CratesAndBarrels/Barrel_1.png',
            'star': 'Collectibles/Stars/Gold.png',
            'sign': 'Interactibles/Signs/Check.png',
        }
        for key, path in pieces.items():
            image = load(world, PREFIX + path)
            if key in {'left', 'turf', 'right', 'snowLeft', 'snowTurf', 'snowRight'}:
                image = image.crop((0, image.getbbox()[1], image.width, image.height))
            elif key not in {'sky', 'clouds', 'hills', 'forest', 'winterSky'}:
                image = image.crop(image.getbbox())
            if key in {'forest', 'winterSky'}:
                image.thumbnail((1240, 720), Image.Resampling.LANCZOS)
            image.save(OUT / (key + '.webp'), 'WEBP', lossless=key not in {'sky', 'forest', 'winterSky'}, quality=92, method=4)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', type=Path)
    pack(parser.parse_args().downloads)
