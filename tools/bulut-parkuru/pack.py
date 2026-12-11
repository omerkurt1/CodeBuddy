"""Pack Segel's PNG animation and Slurpcanon's background and tiles into WebP assets."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'bulut-parkuru'
PREFIX = '2DPlatformerCartoonPack/'


def load(archive, name):
    with archive.open(name) as data:
        return Image.open(data).convert('RGBA')


def pack(downloads):
    OUT.mkdir(parents=True, exist_ok=True)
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
