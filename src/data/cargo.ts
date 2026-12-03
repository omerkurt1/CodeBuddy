import { runLessonPython } from './lessonPython.ts';

export const cargoStarter = `for agirlik in agirliklar:
    if int(agirlik) >= kopru_siniri:
        gonder("servis")
    else:
        gonder("kopru")`;

export const cargoStops = [
  { id: 'birch', name: 'Huş Evi' },
  { id: 'maple', name: 'Akçaağaç Evi' },
  { id: 'olive', name: 'Zeytin Evi' },
] as const;

type Stop = typeof cargoStops[number]['id'];
export type CargoRoute = 'kopru' | 'servis';
export const routeNames = { kopru: 'Köprü', servis: 'Servis yolu' } satisfies Record<CargoRoute, string>;

const shifts = [
  { limit: 3, weights: [2, 3, 5], order: [0, 1, 2] },
  { limit: 4, weights: [4, 6, 1], order: [2, 0, 1] },
  { limit: 2, weights: [6, 1, 2], order: [1, 0, 2] },
  { limit: 5, weights: [7, 5, 4], order: [0, 2, 1] },
  { limit: 4, weights: [4, 2, 7], order: [2, 1, 0] },
  { limit: 3, weights: [3, 6, 2], order: [1, 2, 0] },
] as const;

export function cargoShift(index: number) {
  const shift = shifts[index % shifts.length];
  return {
    limit: shift.limit,
    parcels: shift.order.map((stop, i) => ({ ...cargoStops[stop], weight: shift.weights[i] })),
  };
}

export type CargoShift = ReturnType<typeof cargoShift>;
export type CargoDelivery = { stop: Stop; line: number; route: CargoRoute; blocked: boolean };

export function runCargoPython(source: string, shift: CargoShift) {
  const result = runLessonPython(source, {
    agirliklar: shift.parcels.map(({ weight }) => String(weight)),
    kopru_siniri: shift.limit,
  }, 'gonder');
  const deliveries: CargoDelivery[] = [];
  if (result.status !== 'ran') return { deliveries, error: result.message, line: result.line };

  let detour: { weight: number; name: string } | undefined;
  for (const { value, line } of result.outputs) {
    const parcel = shift.parcels[deliveries.length];
    if (!parcel) return { deliveries, error: 'Bu turda üç koli var. Her koli için bir kez gonder() çağır.', line };
    if (value !== 'kopru' && value !== 'servis') {
      return { deliveries, error: 'gonder() içinde "kopru" veya "servis" kullan.', line };
    }
    const blocked = value === 'kopru' && parcel.weight > shift.limit;
    deliveries.push({ stop: parcel.id, route: value, line, blocked });
    if (blocked) {
      return { deliveries, error: `Bu koli ${parcel.weight} kg. Köprü en fazla ${shift.limit} kg taşıyor.`, line };
    }
    if (value === 'servis' && parcel.weight <= shift.limit) detour ??= parcel;
  }
  if (deliveries.length < shift.parcels.length) {
    return { deliveries, error: 'Depoda hâlâ koli var. Döngüde her koli için bir yol seç.' };
  }
  return detour
    ? { deliveries, error: `Bütün koliler ulaştı. ${detour.name} için ${detour.weight} kg’lık koli köprüden de geçebilir.` }
    : { deliveries, message: 'Bütün koliler ulaştı. Her biri için açık olan en kısa yolu seçtin!' };
}
