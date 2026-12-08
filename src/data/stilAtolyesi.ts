export type StudioMode = 'paper' | 'runway';
export type Category = 'top' | 'bottom' | 'dress' | 'shoe' | 'hair' | 'extra';
type Slot = Exclude<Category, 'extra'> | 'headpiece' | 'back' | 'hand' | 'shoulder';
export type WardrobePiece = { id: string; label: string; slot: Slot; layers: readonly string[]; thumb: number };
export type Outfit = Partial<Record<Slot, WardrobePiece>>;

export const categories: { id: Category; label: string }[] = [
  { id: 'top', label: 'Üstler' }, { id: 'bottom', label: 'Altlar' }, { id: 'dress', label: 'Elbiseler' },
  { id: 'shoe', label: 'Ayakkabı' }, { id: 'hair', label: 'Saç' }, { id: 'extra', label: 'Aksesuar' },
];

export const wardrobe: Record<StudioMode, Record<Category, readonly WardrobePiece[]>> = {
  paper: {
    top: [
      { id: 'top-teal', label: 'Mint sweatshirt', slot: 'top', layers: ['top-teal'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-top-teal-thumb.webp') },
      { id: 'top-lilac', label: 'Lila sweatshirt', slot: 'top', layers: ['top-lilac'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-top-lilac-thumb.webp') },
      { id: 'top-blue', label: 'Yeşil tişört', slot: 'top', layers: ['top-blue'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-top-blue-thumb.webp') },
      { id: 'top-rose', label: 'Şeftali tişört', slot: 'top', layers: ['top-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-top-rose-thumb.webp') },
      { id: 'top-sun', label: 'Sarı tişört', slot: 'top', layers: ['top-sun'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-top-sun-thumb.webp') },
    ],
    bottom: [
      { id: 'bottom-jeans', label: 'Mavi kot', slot: 'bottom', layers: ['bottom-jeans'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bottom-jeans-thumb.webp') },
      { id: 'bottom-moss', label: 'Yeşil kot', slot: 'bottom', layers: ['bottom-moss'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bottom-moss-thumb.webp') },
      { id: 'bottom-rose', label: 'Pembe kot', slot: 'bottom', layers: ['bottom-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bottom-rose-thumb.webp') },
      { id: 'bottom-lilac', label: 'Pileli etek', slot: 'bottom', layers: ['bottom-lilac'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bottom-lilac-thumb.webp') },
      { id: 'bottom-gold', label: 'Gül etek', slot: 'bottom', layers: ['bottom-gold'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bottom-gold-thumb.webp') },
    ],
    dress: [
      { id: 'dress-garden', label: 'Bahar elbisesi', slot: 'dress', layers: ['dress-garden'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-dress-garden-thumb.webp') },
      { id: 'dress-rose', label: 'Gül elbisesi', slot: 'dress', layers: ['dress-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-dress-rose-thumb.webp') },
      { id: 'dress-magic', label: 'Yıldız elbisesi', slot: 'dress', layers: ['dress-magic'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-dress-magic-thumb.webp') },
      { id: 'dress-blue', label: 'Gece elbisesi', slot: 'dress', layers: ['dress-blue'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-dress-blue-thumb.webp') },
    ],
    shoe: [
      { id: 'shoe-white', label: 'Beyaz spor ayakkabı', slot: 'shoe', layers: ['shoe-white'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-shoe-white-thumb.webp') },
      { id: 'shoe-rose', label: 'Pembe babet', slot: 'shoe', layers: ['shoe-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-shoe-rose-thumb.webp') },
      { id: 'shoe-teal', label: 'Mint babet', slot: 'shoe', layers: ['shoe-teal'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-shoe-teal-thumb.webp') },
      { id: 'shoe-gold', label: 'Işıltılı bot', slot: 'shoe', layers: ['shoe-gold'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-shoe-gold-thumb.webp') },
    ],
    hair: [
      { id: 'hair-long', label: 'Uzun saç', slot: 'hair', layers: ['hair-long'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-hair-long-thumb.webp') },
      { id: 'hair-bob', label: 'Küt saç', slot: 'hair', layers: ['hair-bob'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-hair-bob-thumb.webp') },
      { id: 'hair-buns', label: 'Topuz', slot: 'hair', layers: ['hair-buns'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-hair-buns-thumb.webp') },
      { id: 'hair-tails', label: 'İki kuyruk', slot: 'hair', layers: ['hair-tails'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-hair-tails-thumb.webp') },
    ],
    extra: [
      { id: 'tiara', label: 'Altın taç', slot: 'headpiece', layers: ['tiara'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-tiara-thumb.webp') },
      { id: 'bow', label: 'Fiyonk', slot: 'headpiece', layers: ['bow'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-bow-thumb.webp') },
      { id: 'wings', label: 'Peri kanatları', slot: 'back', layers: ['wings'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-wings-thumb.webp') },
      { id: 'wand', label: 'Kalpli asa', slot: 'hand', layers: ['wand'], thumb: require('../../assets/stil-atolyesi/parcalar/paper-wand-thumb.webp') },
    ],
  },
  runway: {
    top: [
      { id: 'top-teal', label: 'Mint ceket', slot: 'top', layers: ['top-teal'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-top-teal-thumb.webp') },
      { id: 'top-lilac', label: 'Lila ceket', slot: 'top', layers: ['top-lilac'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-top-lilac-thumb.webp') },
      { id: 'top-blue', label: 'Mavi yelek', slot: 'top', layers: ['top-blue'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-top-blue-thumb.webp') },
      { id: 'top-rose', label: 'Gül yelek', slot: 'top', layers: ['top-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-top-rose-thumb.webp') },
      { id: 'top-sun', label: 'Altın yelek', slot: 'top', layers: ['top-sun'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-top-sun-thumb.webp') },
    ],
    bottom: [
      { id: 'bottom-jeans', label: 'Mavi pantolon', slot: 'bottom', layers: ['bottom-jeans'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-bottom-jeans-thumb.webp') },
      { id: 'bottom-moss', label: 'Yeşil pantolon', slot: 'bottom', layers: ['bottom-moss'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-bottom-moss-thumb.webp') },
      { id: 'bottom-rose', label: 'Gül pantolon', slot: 'bottom', layers: ['bottom-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-bottom-rose-thumb.webp') },
      { id: 'bottom-lilac', label: 'Lila etek', slot: 'bottom', layers: ['bottom-lilac'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-bottom-lilac-thumb.webp') },
      { id: 'bottom-gold', label: 'Altın etek', slot: 'bottom', layers: ['bottom-gold'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-bottom-gold-thumb.webp') },
    ],
    dress: [
      { id: 'dress-garden', label: 'Bahar elbisesi', slot: 'dress', layers: ['bottom-gold', 'top-sun'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-dress-garden-thumb.webp') },
      { id: 'dress-rose', label: 'Gül elbisesi', slot: 'dress', layers: ['bottom-lilac', 'top-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-dress-rose-thumb.webp') },
      { id: 'dress-blue', label: 'Gece elbisesi', slot: 'dress', layers: ['bottom-lilac', 'top-blue'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-dress-blue-thumb.webp') },
    ],
    shoe: [
      { id: 'shoe-white', label: 'Açık renk bot', slot: 'shoe', layers: ['shoe-white'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-shoe-white-thumb.webp') },
      { id: 'shoe-rose', label: 'Gül bot', slot: 'shoe', layers: ['shoe-rose'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-shoe-rose-thumb.webp') },
      { id: 'shoe-teal', label: 'Mint çizme', slot: 'shoe', layers: ['shoe-teal'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-shoe-teal-thumb.webp') },
      { id: 'shoe-gold', label: 'Deri bot', slot: 'shoe', layers: ['shoe-gold'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-shoe-gold-thumb.webp') },
    ],
    hair: [
      { id: 'hair-long', label: 'Açık renk saç', slot: 'hair', layers: ['hair-long'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-hair-long-thumb.webp') },
      { id: 'hair-chestnut', label: 'Kestane saç', slot: 'hair', layers: ['hair-chestnut'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-hair-chestnut-thumb.webp') },
      { id: 'hair-bob', label: 'Kısa saç', slot: 'hair', layers: ['hair-bob'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-hair-bob-thumb.webp') },
      { id: 'hair-buns', label: 'Topuz', slot: 'hair', layers: ['hair-buns'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-hair-buns-thumb.webp') },
    ],
    extra: [
      { id: 'tiara', label: 'Altın taç', slot: 'headpiece', layers: ['tiara'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-tiara-thumb.webp') },
      { id: 'pauldron', label: 'Omuzluk', slot: 'shoulder', layers: ['pauldron'], thumb: require('../../assets/stil-atolyesi/parcalar/runway-pauldron-thumb.webp') },
    ],
  },
};

const paperLayers: Record<string, number> = {
  'body': require('../../assets/stil-atolyesi/parcalar/paper-body.webp'),
  'bottom-gold': require('../../assets/stil-atolyesi/parcalar/paper-bottom-gold.webp'),
  'bottom-jeans': require('../../assets/stil-atolyesi/parcalar/paper-bottom-jeans.webp'),
  'bottom-lilac': require('../../assets/stil-atolyesi/parcalar/paper-bottom-lilac.webp'),
  'bottom-moss': require('../../assets/stil-atolyesi/parcalar/paper-bottom-moss.webp'),
  'bottom-rose': require('../../assets/stil-atolyesi/parcalar/paper-bottom-rose.webp'),
  'bow': require('../../assets/stil-atolyesi/parcalar/paper-bow.webp'),
  'dress-blue': require('../../assets/stil-atolyesi/parcalar/paper-dress-blue.webp'),
  'dress-garden': require('../../assets/stil-atolyesi/parcalar/paper-dress-garden.webp'),
  'dress-magic': require('../../assets/stil-atolyesi/parcalar/paper-dress-magic.webp'),
  'dress-rose': require('../../assets/stil-atolyesi/parcalar/paper-dress-rose.webp'),
  'hair-back': require('../../assets/stil-atolyesi/parcalar/paper-hair-back.webp'),
  'hair-bob': require('../../assets/stil-atolyesi/parcalar/paper-hair-bob.webp'),
  'hair-buns': require('../../assets/stil-atolyesi/parcalar/paper-hair-buns.webp'),
  'hair-long': require('../../assets/stil-atolyesi/parcalar/paper-hair-long.webp'),
  'hair-tails': require('../../assets/stil-atolyesi/parcalar/paper-hair-tails.webp'),
  'shoe-gold': require('../../assets/stil-atolyesi/parcalar/paper-shoe-gold.webp'),
  'shoe-rose': require('../../assets/stil-atolyesi/parcalar/paper-shoe-rose.webp'),
  'shoe-teal': require('../../assets/stil-atolyesi/parcalar/paper-shoe-teal.webp'),
  'shoe-white': require('../../assets/stil-atolyesi/parcalar/paper-shoe-white.webp'),
  'tiara': require('../../assets/stil-atolyesi/parcalar/paper-tiara.webp'),
  'top-blue': require('../../assets/stil-atolyesi/parcalar/paper-top-blue.webp'),
  'top-lilac': require('../../assets/stil-atolyesi/parcalar/paper-top-lilac.webp'),
  'top-rose': require('../../assets/stil-atolyesi/parcalar/paper-top-rose.webp'),
  'top-sun': require('../../assets/stil-atolyesi/parcalar/paper-top-sun.webp'),
  'top-teal': require('../../assets/stil-atolyesi/parcalar/paper-top-teal.webp'),
  'wand': require('../../assets/stil-atolyesi/parcalar/paper-wand.webp'),
  'wings': require('../../assets/stil-atolyesi/parcalar/paper-wings.webp'),
};

const runwayLayers: Record<string, readonly [number, number]> = {
  'body': [require('../../assets/stil-atolyesi/parcalar/runway-body-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-body-side.webp')],
  'bottom-gold': [require('../../assets/stil-atolyesi/parcalar/runway-bottom-gold-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-bottom-gold-side.webp')],
  'bottom-jeans': [require('../../assets/stil-atolyesi/parcalar/runway-bottom-jeans-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-bottom-jeans-side.webp')],
  'bottom-lilac': [require('../../assets/stil-atolyesi/parcalar/runway-bottom-lilac-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-bottom-lilac-side.webp')],
  'bottom-moss': [require('../../assets/stil-atolyesi/parcalar/runway-bottom-moss-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-bottom-moss-side.webp')],
  'bottom-rose': [require('../../assets/stil-atolyesi/parcalar/runway-bottom-rose-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-bottom-rose-side.webp')],
  'hair-bob': [require('../../assets/stil-atolyesi/parcalar/runway-hair-bob-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-hair-bob-side.webp')],
  'hair-buns': [require('../../assets/stil-atolyesi/parcalar/runway-hair-buns-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-hair-buns-side.webp')],
  'hair-chestnut': [require('../../assets/stil-atolyesi/parcalar/runway-hair-chestnut-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-hair-chestnut-side.webp')],
  'hair-long': [require('../../assets/stil-atolyesi/parcalar/runway-hair-long-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-hair-long-side.webp')],
  'pants': [require('../../assets/stil-atolyesi/parcalar/runway-pants-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-pants-side.webp')],
  'pauldron': [require('../../assets/stil-atolyesi/parcalar/runway-pauldron-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-pauldron-side.webp')],
  'shoe-gold': [require('../../assets/stil-atolyesi/parcalar/runway-shoe-gold-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-shoe-gold-side.webp')],
  'shoe-rose': [require('../../assets/stil-atolyesi/parcalar/runway-shoe-rose-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-shoe-rose-side.webp')],
  'shoe-teal': [require('../../assets/stil-atolyesi/parcalar/runway-shoe-teal-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-shoe-teal-side.webp')],
  'shoe-white': [require('../../assets/stil-atolyesi/parcalar/runway-shoe-white-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-shoe-white-side.webp')],
  'tiara': [require('../../assets/stil-atolyesi/parcalar/runway-tiara-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-tiara-side.webp')],
  'top-blue': [require('../../assets/stil-atolyesi/parcalar/runway-top-blue-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-top-blue-side.webp')],
  'top-lilac': [require('../../assets/stil-atolyesi/parcalar/runway-top-lilac-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-top-lilac-side.webp')],
  'top-rose': [require('../../assets/stil-atolyesi/parcalar/runway-top-rose-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-top-rose-side.webp')],
  'top-sun': [require('../../assets/stil-atolyesi/parcalar/runway-top-sun-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-top-sun-side.webp')],
  'top-teal': [require('../../assets/stil-atolyesi/parcalar/runway-top-teal-front.webp'), require('../../assets/stil-atolyesi/parcalar/runway-top-teal-side.webp')],
};

export const initialOutfit: Record<StudioMode, Outfit> = {
  paper: { top: wardrobe.paper.top[0], bottom: wardrobe.paper.bottom[0], shoe: wardrobe.paper.shoe[0], hair: wardrobe.paper.hair[0] },
  runway: { top: wardrobe.runway.top[0], bottom: wardrobe.runway.bottom[0], shoe: wardrobe.runway.shoe[0], hair: wardrobe.runway.hair[0] },
};

export function outfitLayers(mode: StudioMode, outfit: Outfit, angled: boolean) {
  const piece = (slot: Slot) => outfit[slot]?.layers ?? [];
  const clothes = outfit.dress ? piece('dress') : [...piece('bottom'), ...piece('top')];
  const ids = mode === 'paper' ? [
    ...piece('back'), ...(outfit.hair?.id === 'hair-long' ? ['hair-back'] : []), 'body',
    ...piece('shoe'), ...clothes, ...piece('hair'), ...piece('hand'), ...piece('headpiece'),
  ] : [
    'body', ...(outfit.dress || outfit.bottom?.id === 'bottom-lilac' || outfit.bottom?.id === 'bottom-gold' ? ['pants'] : []),
    ...piece('shoe'), ...clothes, ...piece('shoulder'), ...piece('hair'), ...piece('headpiece'),
  ];
  return ids.map((id) => ({ id, source: mode === 'paper' ? paperLayers[id] : runwayLayers[id][angled ? 1 : 0] }));
}

export function equipPiece(outfit: Outfit, item: WardrobePiece): Outfit {
  const { slot } = item;
  if (['headpiece', 'back', 'hand', 'shoulder', 'dress'].includes(slot) && outfit[slot]?.id === item.id) {
    return { ...outfit, [slot]: undefined };
  }
  if (slot === 'top' || slot === 'bottom') return { ...outfit, dress: undefined, [slot]: item };
  return { ...outfit, [slot]: item };
}
