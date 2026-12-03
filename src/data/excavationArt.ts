export const foxFrames = {
  ready: [require('../../assets/excavation/fox-ready.webp')],
  sniff: [
    require('../../assets/excavation/fox-sniff-0.webp'),
    require('../../assets/excavation/fox-sniff-1.webp'),
    require('../../assets/excavation/fox-sniff-2.webp'),
    require('../../assets/excavation/fox-sniff-3.webp'),
    require('../../assets/excavation/fox-sniff-4.webp'),
  ],
  dig: [
    require('../../assets/excavation/fox-dig-0.webp'),
    require('../../assets/excavation/fox-dig-1.webp'),
    require('../../assets/excavation/fox-dig-2.webp'),
    require('../../assets/excavation/fox-dig-3.webp'),
    require('../../assets/excavation/fox-dig-4.webp'),
    require('../../assets/excavation/fox-dig-5.webp'),
  ],
  blocked: [
    require('../../assets/excavation/fox-blocked-0.webp'),
    require('../../assets/excavation/fox-blocked-1.webp'),
    require('../../assets/excavation/fox-blocked-2.webp'),
    require('../../assets/excavation/fox-blocked-3.webp'),
  ],
  walk: [
    require('../../assets/excavation/fox-walk-0.webp'),
    require('../../assets/excavation/fox-walk-1.webp'),
    require('../../assets/excavation/fox-walk-2.webp'),
    require('../../assets/excavation/fox-walk-3.webp'),
  ],
  found: [
    require('../../assets/excavation/fox-found-0.webp'),
    require('../../assets/excavation/fox-found-1.webp'),
    require('../../assets/excavation/fox-found-2.webp'),
    require('../../assets/excavation/fox-found-3.webp'),
  ],
} as const;

export const surfaceArt = require('../../assets/excavation/surface.webp');
export const soilArt = require('../../assets/excavation/soil.webp');
export const rockArt = require('../../assets/excavation/rock.webp');
export const chestFrames = [
  require('../../assets/excavation/chest-closed.webp'),
  require('../../assets/excavation/chest-lifting.webp'),
  require('../../assets/excavation/chest-open.webp'),
] as const;

export const excavationAssets = [surfaceArt, soilArt, rockArt, ...chestFrames, ...Object.values(foxFrames).flat()];
