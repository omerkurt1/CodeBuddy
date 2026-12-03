import { runPythonSequence } from './pythonSequence.ts';

export const farmRoutine = ['tavuklara_yem_ver', 'koyunu_agila_al', 'inegi_yemlige_gotur', 'ordegi_golete_gotur'] as const;
export type FarmCommand = typeof farmRoutine[number];

export const farmStarter = '# Sabah bakımı\ntavuklara_yem_ver()\nkoyunu_agila_al\ninegi_yemlige_gotur()\nordegi_golete_gotur()';

export const farmTasks = {
  tavuklara_yem_ver: { label: 'Tavuk ve civciv', action: 'Tavukla civciv yeme koşuyor.' },
  koyunu_agila_al: { label: 'Koyun', action: 'Koyun ağıla yürüyor.' },
  inegi_yemlige_gotur: { label: 'İnek', action: 'İnek yemliğe yaklaşıyor.' },
  ordegi_golete_gotur: { label: 'Ördek', action: 'Ördek gölete yürüyor.' },
} satisfies Record<FarmCommand, { label: string; action: string }>;

export const farmStepMs = 1050;

export function runFarmPython(source: string) {
  return runPythonSequence(source, farmRoutine, true);
}
