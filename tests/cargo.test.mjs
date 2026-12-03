import assert from 'node:assert/strict';
import test from 'node:test';
import { cargoShift, cargoStarter, runCargoPython } from '../src/data/cargo.ts';

test('the repaired condition sends the right route across all six manifests', () => {
  const first = cargoShift(0);
  const starter = runCargoPython(cargoStarter, first);
  assert.deepEqual(starter.deliveries.map(({ route }) => route), ['kopru', 'servis', 'servis']);
  assert.match(starter.error, /köprüden de geçebilir/);
  const fix = cargoStarter.replace('>=', '>');
  const manifests = new Set();
  for (let seed = 0; seed < 6; seed++) {
    const shift = cargoShift(seed);
    manifests.add(JSON.stringify(shift));
    const result = runCargoPython(fix, shift);
    assert.ok(result.message);
    assert.deepEqual(result.deliveries.map(({ stop, route }) => [stop, route]),
      shift.parcels.map(({ id, weight }) => [id, weight > shift.limit ? 'servis' : 'kopru']));
  }
  assert.equal(manifests.size, 6);
  assert.deepEqual(cargoShift(6), first);
});

test('an overloaded crossing is blocked and bad Python has actionable feedback', () => {
  const first = cargoShift(0);
  const overloaded = runCargoPython('for x in agirliklar:\n    gonder("kopru")', first);
  assert.deepEqual(overloaded.deliveries.map(({ blocked }) => blocked), [false, false, true]);
  assert.equal(overloaded.line, 2);
  assert.match(overloaded.error, /5 kg/);
  const mixed = runCargoPython(cargoStarter.replace('int(agirlik)', 'agirlik'), first);
  assert.equal(mixed.line, 2);
  assert.match(mixed.error, /karşılaştırılamıyor/);
  assert.match(runCargoPython('gonder(', first).error, /okuyamadı/);
  assert.match(runCargoPython('gonder("yan yol")', first).error, /servis/);
  assert.match(runCargoPython('gonder("kopru")', first).error, /hâlâ koli var/);
  assert.match(runCargoPython('for x in agirliklar:\n    for y in agirliklar:\n        gonder("servis")', first).error, /üç koli var/);
});

test('a route function with if and an early return is accepted', () => {
  const source = `def rota(agirlik):
    if int(agirlik) > kopru_siniri:
        return "servis"
    return "kopru"

for agirlik in agirliklar:
    gonder(rota(agirlik))`;
  assert.ok(runCargoPython(source, cargoShift(3)).message);
});
