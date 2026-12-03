import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import map from '../../assets/cargo/map.json';
import { Copy } from './ui';
import { cargoStops, type CargoDelivery } from '../data/cargo';
import { fonts } from '../theme';

type Point = readonly number[];
type Animation = 'still' | 'walk' | 'cheer';

const cargoArt = {
  town: require('../../assets/cargo/town.webp'),
  robot: require('../../assets/cargo/robot.webp'),
  parcel: require('../../assets/cargo/parcel.webp'),
  walk: require('../../assets/cargo/walk.webp'),
  cheer: require('../../assets/cargo/cheer.webp'),
};

const paint = {
  bay: '#A9E3EF', ink: '#143843', white: '#FFFFFF', lane: '#244B58',
  bridge: '#FFE18A', service: '#DBF8ED', success: '#136450', blocked: '#A63129',
};

const arrivalMs = 690;
const returnMs = 1100;
const travelTime = ({ blocked, route }: CargoDelivery) => blocked ? 1100 : route === 'servis' ? 2500 : 1750;

export function cargoDeliveryTime(delivery: CargoDelivery, hasNext: boolean) {
  return travelTime(delivery) + arrivalMs + (hasNext ? returnMs : 0);
}

function journey(delivery: CargoDelivery) {
  const destination = map[delivery.stop];
  if (delivery.blocked) return [map.depot, map.west, map.bridgeWest];
  const approach = delivery.stop === 'olive' ? [map.oliveLane, destination] : [destination];
  const crossing = delivery.route === 'servis'
    ? [map.westService, map.eastService, map.east]
    : [map.bridgeWest, map.bridgeEast];
  return [map.depot, map.west, ...crossing, ...approach];
}

function follow(points: Point[], fraction: number) {
  const distances = points.slice(1).map((point, index) =>
    Math.hypot(point[0] - points[index][0], (point[1] - points[index][1]) * .7));
  let left = distances.reduce((sum, value) => sum + value, 0) * fraction;
  for (const [index, distance] of distances.entries()) {
    const from = points[index];
    const to = points[index + 1];
    if (left <= distance || index === distances.length - 1) {
      const ratio = Math.min(1, left / distance);
      return [from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio];
    }
    left -= distance;
  }
  return points[0];
}

function Robot({ point, frame, animation, carrying }: {
  point: Point; frame: number; animation: Animation; carrying: boolean;
}) {
  const animated = animation !== 'still';
  const source = animated ? cargoArt[animation] : cargoArt.robot;
  return (
    <View pointerEvents="none" style={[styles.robotPosition, { left: `${point[0] - 11.5}%`, top: `${point[1] - 30}%` }]}>
      <View style={styles.shadow} />
      <View style={styles.robotCrop} testID="cargo-robot">
        <Image
          source={source} accessible={false} contentFit="fill" allowDownscaling={false} cachePolicy="memory"
          style={animated ? {
            position: 'absolute', width: '400%', height: '200%',
            left: `${-(frame % 4) * 100}%`, top: `${-Math.floor(frame / 4) * 100}%`,
          } : StyleSheet.absoluteFill}
        />
      </View>
      {carrying && <Image source={cargoArt.parcel} accessible={false} contentFit="contain" style={styles.carriedBox} />}
    </View>
  );
}

export function CargoStage({ deliveries, active, done, reduced, finished }: {
  deliveries: readonly CargoDelivery[]; active?: CargoDelivery; done: readonly string[]; reduced: boolean; finished: boolean;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active || reduced) return;
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - start), 42);
    return () => clearInterval(timer);
  }, [active, reduced]);

  const outboundMs = active ? travelTime(active) : 0;
  const arrival = reduced || elapsed >= outboundMs;
  const last = deliveries.at(-1);
  const destination = (delivery: CargoDelivery) => delivery.blocked ? map.bridgeWest : map[delivery.stop];
  const path = active ? journey(active) : [];
  const returning = active && active !== last && elapsed >= outboundMs + arrivalMs;
  const progress = returning ? 1 - (elapsed - outboundMs - arrivalMs) / returnMs : elapsed / outboundMs;
  const point = active
    ? reduced ? destination(active) : follow(path, Math.min(1, Math.max(0, progress)))
    : finished && last ? destination(last) : map.depot;
  const animation = active && !reduced
    ? returning || !arrival ? 'walk' : active.blocked ? 'still' : 'cheer'
    : 'still';
  const frame = animation === 'cheer'
    ? Math.min(7, Math.floor((elapsed - outboundMs) * 8 / arrivalMs))
    : Math.floor(elapsed / 85) % 8;

  return (
    <View style={styles.stage} testID="cargo-stage" accessibilityLabel="Mahalle haritası. Depo, iki geçiş ve üç teslimat evi.">
      <Image accessible={false} source={cargoArt.town} style={StyleSheet.absoluteFill} contentFit="fill" />
      {path.slice(1).map(([x, y], index) => {
        const [startX, startY] = path[index];
        const dx = x - startX;
        const dy = (y - startY) * .7;
        const length = Math.hypot(dx, dy);
        return <View key={index} accessible={false} pointerEvents="none" style={[styles.trace, {
          left: `${(startX + x - length) / 2}%`, top: `${(startY + y) / 2}%`, width: `${length}%`,
          transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
          backgroundColor: active?.route === 'servis' ? paint.service : paint.bridge,
        }]} />;
      })}
      <View style={[styles.sign, styles.serviceTag]}><Copy style={styles.signText}>Servis yolu</Copy></View>
      <View style={[styles.sign, styles.bridgeTag, (active?.blocked || finished && last?.blocked) && styles.closedTag]}>
        <Copy style={[styles.signText, (active?.blocked || finished && last?.blocked) && styles.closedText]}>Kısa köprü</Copy>
      </View>
      {cargoStops.map(({ id }, index) => {
        const [x, y] = map[id];
        const delivered = done.includes(id) || (arrival && active?.stop === id && !active.blocked);
        return (
          <View key={id} style={[styles.stop, delivered && styles.completed, { left: `${x - 2.6}%`, top: `${y - 5}%` }]}>
            {delivered ? <Feather name="check" size={13} color={paint.white} /> : <Copy style={styles.stopText}>{index + 1}</Copy>}
          </View>
        );
      })}
      <Robot point={point} animation={animation} frame={frame} carrying={!!active && !arrival && !reduced} />
    </View>
  );
}


const styles = StyleSheet.create({
  stage: { backgroundColor: paint.bay, width: '100%', aspectRatio: 10 / 7, overflow: 'hidden' },
  trace: { position: 'absolute', height: 3, borderRadius: 2, opacity: .9 },
  sign: { position: 'absolute', left: '46%', paddingVertical: 3, paddingHorizontal: 6, borderRadius: 5, zIndex: 1 },
  serviceTag: { top: '36%', backgroundColor: paint.service },
  bridgeTag: { left: '37%', top: '66%', backgroundColor: paint.bridge },
  closedTag: { backgroundColor: paint.blocked },
  closedText: { color: paint.white },
  signText: { color: paint.ink, fontSize: 11, lineHeight: 14, fontFamily: fonts.black },
  stop: { position: 'absolute', width: '5.2%', minWidth: 17, aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
    borderRadius: 35, backgroundColor: paint.white, borderWidth: 1, borderColor: paint.lane, zIndex: 1 },
  completed: { backgroundColor: paint.success, borderColor: paint.success },
  stopText: { color: paint.ink, fontFamily: fonts.black, fontSize: 12, lineHeight: 16 },
  robotPosition: { position: 'absolute', width: '23%', aspectRatio: 1, zIndex: 2 },
  robotCrop: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  shadow: { position: 'absolute', width: '53%', height: '12%', left: '23.5%', top: '86%', borderRadius: 80, backgroundColor: '#12383F44' },
  carriedBox: { position: 'absolute', width: '31%', height: '31%', left: '52%', top: '52%' },
});
