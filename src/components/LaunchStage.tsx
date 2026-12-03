import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

export type LaunchPhase = 'standby' | 'warning' | 'power' | 'gate' | 'takeoff' | 'orbit';
export const flightTime = 1_180;

const art = {
  room: require('../../assets/launch/room.webp'),
  ship: require('../../assets/launch/ship.webp'),
  fan: require('../../assets/launch/fan.webp'),
  gates: [
    require('../../assets/launch/hangar-0.webp'),
    require('../../assets/launch/hangar-1.webp'),
    require('../../assets/launch/hangar-2.webp'),
    require('../../assets/launch/hangar-3.webp'),
  ],
};

function Fan({ active, reduced }: { active: boolean; reduced: boolean }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active || reduced) return;
    const timer = setInterval(() => setFrame((index) => (index + 1) % 8), 65);
    return () => clearInterval(timer);
  }, [active, reduced]);
  const index = active && !reduced ? frame : 0;
  return (
    <View style={styles.fan}>
      <Image source={art.fan} contentFit="fill" style={[styles.fanSheet, {
        left: `-${(index % 4) * 100}%`,
        top: `-${Math.floor(index / 4) * 100}%`,
      }]} />
    </View>
  );
}

export function LaunchStage({ phase, door, reduced, width }: {
  phase: LaunchPhase;
  door: number;
  reduced: boolean;
  width: number;
}) {
  const [flight] = useState(() => new Animated.Value(0));
  const exterior = phase === 'gate' || phase === 'takeoff' || phase === 'orbit';
  const inFlight = phase === 'takeoff' && !reduced;
  useEffect(() => {
    flight.setValue(0);
    if (!inFlight) return;
    const animation = Animated.timing(flight, {
      toValue: 1, duration: flightTime, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [flight, inFlight]);

  const translateX = flight.interpolate({ inputRange: [0, 1], outputRange: [0, width * .13] });
  const translateY = flight.interpolate({ inputRange: [0, 1], outputRange: [0, -width * .24] });
  const scale = flight.interpolate({ inputRange: [0, 1], outputRange: [1, .31] });

  return (
    <View style={styles.scene} accessible accessibilityRole="image"
      accessibilityLabel={exterior ? 'Finn’in gemisi ve hangar' : 'Finn’in bulunduğu kontrol odası'}>
      <Image source={exterior ? art.gates[door] : art.room} contentFit="fill" style={StyleSheet.absoluteFill}
        testID={exterior ? 'launch-hangar-' + door : 'launch-room'} />
      {!exterior && (
        <View style={[styles.signal, phase === 'power' && styles.signalReady, phase === 'warning' && styles.signalWarning]} />
      )}
      {!exterior && <Fan active={phase === 'power'} reduced={reduced} />}
      {exterior && phase !== 'orbit' && (
        <Animated.View style={[styles.ship, { transform: [{ translateX }, { translateY }, { scale }] }]}>
          {inFlight && <View style={styles.exhaust}><View style={styles.exhaustCore} /></View>}
          <Image source={art.ship} contentFit="contain" style={StyleSheet.absoluteFill} testID="launch-ship" />
        </Animated.View>
      )}
      {phase === 'orbit' && <Image source={art.ship} contentFit="contain" style={styles.orbit} testID="launch-orbit" />}
    </View>
  );
}

const ink = { backdrop: '#0F2D42', lightOff: '#496B78', lightOn: '#8DF3CB', alert: '#FFBD70', plume: '#F78238', core: '#FFE4A4' };

const styles = StyleSheet.create({
  scene: { width: '100%', aspectRatio: 840 / 508, backgroundColor: ink.backdrop, overflow: 'hidden' },
  signal: { position: 'absolute', left: '25%', top: '44.5%', width: '1.3%', aspectRatio: 1, borderRadius: 12, backgroundColor: ink.lightOff },
  signalReady: { backgroundColor: ink.lightOn },
  signalWarning: { backgroundColor: ink.alert },
  fan: { position: 'absolute', left: '6%', top: '21%', width: '11%', aspectRatio: 1, overflow: 'hidden' },
  fanSheet: { position: 'absolute', width: '400%', height: '200%' },
  ship: { position: 'absolute', left: '29%', bottom: '10%', width: '42%', height: '47%' },
  exhaust: { position: 'absolute', left: '39%', width: '24%', height: '35%', bottom: '-12%',
    borderRadius: 30, backgroundColor: ink.plume, alignItems: 'center', opacity: .82, transform: [{ rotate: '14deg' }] },
  exhaustCore: { width: '42%', height: '90%', backgroundColor: ink.core, borderRadius: 30 },
  orbit: { position: 'absolute', left: '56.5%', top: '19.5%', width: '13%', height: '14.5%' },
});
