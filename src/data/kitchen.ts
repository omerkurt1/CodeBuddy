import { runPythonSequence } from './pythonSequence.ts';

export const kitchenLevels = {
  pizza: {
    title: 'Pizza Restoranı',
    file: 'pizza.py',
    order: 'Bir peynirli ve sucuklu pizza',
    task: 'Peyniri ekleyen komutta bir yazım hatası var. Düzelt ve siparişi kutula.',
    hint: 'Python’da bir fonksiyonu çalıştırmak için adının sonuna () koy.',
    starter: '# Pizza siparişi\nsos_sur()\npeynir_ekle\nsucuk_ekle()\npisir()\nkutula()',
    recipe: ['sos_sur', 'peynir_ekle', 'sucuk_ekle', 'pisir', 'kutula'],
  },
  sushi: {
    title: 'Sushi Tezgâhı',
    file: 'sushi.py',
    order: 'Somonlu sushi rulosu',
    task: 'Döngüyü düzelt. Somonu üç kez ekle, sonra ruloyu sarıp dilimle.',
    hint: 'for satırını iki noktayla bitir. Sadece tekrarlanacak komutu dört boşluk içeri yaz.',
    starter: '# Sushi siparişi\npirinc_ser()\nfor parca in range(3)\nsomon_ekle()\nrulo_yap()\ndilimle()',
    recipe: ['pirinc_ser', 'somon_ekle', 'somon_ekle', 'somon_ekle', 'rulo_yap', 'dilimle'],
  },
} as const;

export type KitchenLevel = keyof typeof kitchenLevels;
export type KitchenCommand = typeof kitchenLevels[KitchenLevel]['recipe'][number];
export function runKitchenPython(level: KitchenLevel, input: string) {
  return runPythonSequence<KitchenCommand>(input, kitchenLevels[level].recipe, level === 'sushi');
}
