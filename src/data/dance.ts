import { runPythonSequence } from './pythonSequence.ts';

export const danceStarter = '# Sekiz vuruşluk kombo\ngiris()\nfor _ in range(1):\n    ayak_oyunu()\nfinal_pozu()';
export const danceCombo = ['giris', 'ayak_oyunu', 'ayak_oyunu', 'final_pozu'] as const;
export const danceBeatMs = 625;
export type DanceCommand = typeof danceCombo[number];

export const danceLabels: Record<DanceCommand, string> = {
  giris: 'Giriş',
  ayak_oyunu: 'Ayak oyunu',
  final_pozu: 'Final pozu',
};

export function runDancePython(source: string) {
  return runPythonSequence(source, danceCombo, true, true);
}
