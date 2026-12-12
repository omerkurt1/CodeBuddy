import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import { advanceDrag, answerDrag, distance, dragCarIds, dragCars, dragLesson, newRace, nitroGain, nitroSeconds, opponents, rpm, shift, startRace, type Race } from '../data/dragRace';
import { playCue, startEngine, tuneEngine } from '../data/demoAudio';
import { fonts } from '../theme';

const art = {
  background: require('../../assets/drag-race/track.webp'),
  sport: require('../../assets/drag-race/player.webp'),
  hatchback: require('../../assets/drag-race/rival.webp'),
  sedan: require('../../assets/drag-race/sedan.webp'),
  formula: require('../../assets/drag-race/formula.webp'),
  future: require('../../assets/drag-race/future.webp'),
  pedal: require('../../assets/drag-race/pedal-rest.webp'),
  pedalPressed: require('../../assets/drag-race/pedal-pressed.webp'),
  shifter: require('../../assets/drag-race/shift-rest.webp'),
  shiftUp: require('../../assets/drag-race/shift-up.webp'),
  shiftDown: require('../../assets/drag-race/shift-down.webp'),
  nitro: require('../../assets/drag-race/nitro.webp'),
  smoke: require('../../assets/drag-race/smoke.webp'),
};
const c = { page: '#101723', panel: '#1A2535', ink: '#F4F0E7', muted: '#B5C2D2', amber: '#FFC76E', aqua: '#7EF6EC', line: '#435369' };
const dials = Array.from({ length: 17 }, (_, index) => index);

export default function DragRace() {
  const learning = useArcadeLesson(dragLesson, 'Piste çık');
  const foreground = useGameForeground();
  const { width } = useWindowDimensions();
  const [race, setRace] = useState(newRace);
  const [round, setRound] = useState(0);
  const [gas, setGas] = useState(false);
  const pedalPointer = useRef<number | null>(null);
  const [keyGas, setKeyGas] = useState(false);
  const [best, setBest] = useState<number>();
  const reduced = useReducedLessonMotion();
  const throttle = gas || keyGas;
  const active = !learning.paused && foreground && race.phase !== 'ready' && race.phase !== 'finish';
  const trackWidth = Math.min(1080, width - 20);
  const trackHeight = Math.round(Math.max(318, Math.min(440, trackWidth * .44)));
  const revs = rpm(race);
  const [lowRpm, highRpm] = dragCars[race.car].band;
  const inBand = revs >= lowRpm && revs <= highRpm;
  const narrowGarage = trackWidth < 610;
  const automatic = race.transmission === 'automatic';
  const hud = useGameCodeHud('degiskenler');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const [sound, setSound] = useState(true);
  const low = useAudioPlayer(require('../../assets/demo-audio/loop_0.wav'));
  const high = useAudioPlayer(require('../../assets/demo-audio/loop_5_0.wav'));
  const click = useAudioPlayer(require('../../assets/demo-audio/shift.wav'));
  const boost = useAudioPlayer(require('../../assets/demo-audio/nitro.wav'));
  const lastGear = useRef(race.gear);
  const mix = Math.round(Math.max(0, Math.min(1, (revs - 2200) / 5000)) * 12) / 12;
  const enginesOn = sound && active && (race.phase === 'race' || race.phase === 'countdown');

  function startEngines() {
    startEngine(low);
    startEngine(high);
  }

  useEffect(() => {
    if (!enginesOn) { low.pause(); high.pause(); return; }
    startEngine(low);
    startEngine(high);
  }, [enginesOn, high, low]);

  useEffect(() => {
    tuneEngine(low, (1 - mix) * .31, .9 + mix * .34);
    tuneEngine(high, mix * .28, .83 + mix * .25);
  }, [high, low, mix]);

  useEffect(() => {
    if (race.phase === 'race' && race.gear !== lastGear.current && sound && active) {
      playCue(click, .55);
    }
    lastGear.current = race.gear;
  }, [active, click, race.gear, race.phase, sound]);
  const analysis = useGameReview(active && race.phase === 'question');

  useEffect(() => {
    if (!active) return;
    let handle: number;
    let last: number | undefined;
    function tick(now: number) {
      last ??= now;
      if (now - last >= 27) {
        const dt = Math.min(now - last, 80) / 1000;
        last = now;
        setRace((previous) => advanceDrag(previous, dt, throttle, round));
      }
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [active, round, throttle]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    function release(event: PointerEvent) {
      if (event.pointerId === pedalPointer.current) {
        pedalPointer.current = null;
        setGas(false);
      }
    }
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    return () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || learning.paused || !foreground) return;
    const isGas = (event: KeyboardEvent) => event.code === 'ArrowUp' || event.code === 'KeyW';
    const down = (event: KeyboardEvent) => {
      if (race.phase !== 'race' && race.phase !== 'countdown') return;
      if (isGas(event)) { event.preventDefault(); setKeyGas(true); }
      else if (!automatic && !event.repeat && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
        event.preventDefault();
        const dir = event.code === 'ArrowRight' ? 1 : -1;
        pushCode(`vites = vites ${dir > 0 ? '+ 1' : '- 1'}`, `Devir: ${revs}`);
        setRace((previous) => shift(previous, dir, throttle));
      }
    };
    const up = (event: KeyboardEvent) => { if (isGas(event)) setKeyGas(false); };
    const cancel = () => { pedalPointer.current = null; setGas(false); setKeyGas(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', cancel);
    };
  }, [automatic, race.phase, throttle, learning.paused, foreground, pushCode, revs]);

  function remember() {
    setGas(false);
    setKeyGas(false);
    learning.remember();
  }

  function restart(next: number) {
    analysis.reset();
    resetCode('hiz = 0', `${opponents[next].name} karşısında!`);
    if (race.phase === 'finish') setBest((previous) => Math.min(previous ?? Infinity, race.elapsed));
    setGas(false);
    setKeyGas(false);
    setRound(next);
    setRace(newRace(race.transmission, race.car));
  }

  if (learning.intro) return learning.intro;
  const shownBest = race.phase === 'finish' ? Math.min(best ?? Infinity, race.elapsed) : best;
  return (
    <SafeAreaView style={s.page}>
      <StatusBar style="light" />
      {learning.review}
      <ScrollView scrollEnabled={Platform.OS === 'web' || !gas} keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
        <View style={[s.desk, { width: trackWidth }]}>
          <View style={s.header}>
            <Action accessibilityLabel="Oyunlar" onPress={() => router.replace('/oyunlar')} style={s.headerIcon}>
              <Feather name="arrow-left" size={22} color={c.ink} />
            </Action>
            <View style={s.titleWrap}>
              <Copy accessibilityRole="header" style={s.title}>Drag Yarışı</Copy>
              <Copy style={s.subtitle}>{opponents[round].name} · {hud.meta.label}</Copy>
            </View>
            <Action accessibilityLabel={sound ? 'Sesi kapat' : 'Sesi aç'} onPress={() => {
              if (!sound && active && (race.phase === 'countdown' || race.phase === 'race')) startEngines();
              if (sound) boost.pause();
              setSound(!sound);
            }} style={s.headerIcon}><Feather name={sound ? 'volume-2' : 'volume-x'} size={19} color={c.ink} /></Action>
            <Action accessibilityLabel="Yarışı sıfırla" onPress={() => restart(round)} style={s.headerIcon}>
              <Feather name="rotate-ccw" size={19} color={c.ink} />
            </Action>
          </View>
          <RememberLesson onPress={remember} ink={c.aqua} />
          {race.phase === 'ready' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={narrowGarage} contentContainerStyle={s.garage}
              accessibilityLabel="Araç seçimi">
              {dragCarIds.map((id) => {
                const car = dragCars[id];
                const selected = race.car === id;
                return <Action key={id} accessibilityLabel={car.label} accessibilityState={{ selected }} aria-pressed={selected}
                  onPress={() => setRace(newRace(car.transmission, id))}
                  style={[s.carChoice, { width: narrowGarage ? 106 : (trackWidth - 32) / dragCarIds.length }, selected && s.carSelected]}>
                  <Image source={art[id]} style={s.garageCar} contentFit="contain" accessible={false} />
                  <Copy style={s.carLabel}>{car.name}</Copy>
                  <Copy style={s.carTransmission}>{car.transmission === 'manual' ? 'Manuel' : 'Otomatik'}</Copy>
                </Action>;
              })}
            </ScrollView>
          )}
          <View style={[s.scene, { height: trackHeight }]} testID="drag-track">
            <Track race={race} width={trackWidth} height={trackHeight} reduced={reduced} />
            <View pointerEvents="none" style={s.raceHud}>
              <View style={s.progress}>
                <View style={s.midpoint} />
                <View style={[s.marker, s.markerRival, { left: `${Math.min(100, race.rivalX / distance * 100)}%` }]} />
                <View style={[s.marker, s.markerPlayer, { left: `${race.x / distance * 100}%` }]} />
              </View>
              <Copy testID="drag-clock" style={s.clock}>{race.elapsed.toFixed(2)} sn</Copy>
            </View>
            {race.warning !== undefined && <View pointerEvents="none" style={s.warning}>
              <Copy accessibilityLiveRegion="polite" testID="drag-question-warning" style={s.warningText}>Nitro sorusu {Math.ceil(race.warning)}</Copy>
            </View>}
            {race.phase === 'ready' && <View style={s.center}>
              <Action style={s.primary} onPress={() => {
                if (sound) startEngines();
                resetCode(`vites = ${race.gear}`, 'Yarış başlıyor!');
                setRace(startRace);
              }}>
                <Feather name="flag" color={c.page} size={18} /><Copy style={s.primaryLabel}>Yarışa başla</Copy>
              </Action>
            </View>}
            {race.phase === 'countdown' && <View pointerEvents="none" style={s.center}>
              <Copy style={s.countdown}>{Math.ceil(race.phaseTime)}</Copy>
            </View>}
            {race.phase === 'race' && <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={trackWidth < 500} />}
            {race.phase === 'question' && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="boost"
                heading="Nitro Güçlendirme Kodu"
                rewardText={`+${nitroGain} km/sa Nitro`}
                liveContext={`Anlık hızın: ${Math.round(race.speed)} km/sa · Vites: ${race.gear} · Nitro: +${nitroGain}`}
                compact={trackWidth < 500}
                record={analysis.record}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed) {
                    if (sound) playCue(boost, .52);
                    pushCode(`hiz = hiz + ${nitroGain}`, 'Nitro açıldı!');
                  }
                  setRace((previous) => answerDrag(previous, round, passed ? 'hiz = hiz + nitro' : undefined, !passed));
                }}
              />
            )}
            {race.phase === 'finish' && <View style={s.overlay}>
              <View style={s.event}>
                <Copy accessibilityRole="header" style={s.eventTitle}>{race.won ? 'Yarışı kazandın!' : 'Yarış bitti'}</Copy>
                <Copy style={s.eventText}>{race.elapsed.toFixed(2)} sn · En iyi {shownBest?.toFixed(2)} sn</Copy>
                <View style={s.options}>
                  <Action style={s.option} onPress={() => restart(round)}><Copy style={s.primaryLabel}>Yeniden oyna</Copy></Action>
                  <GameReviewLink answers={analysis.answers} codeLog={hud.liveEntries} />
                  <Action style={s.option} onPress={() => restart((round + 1) % opponents.length)}><Copy style={s.primaryLabel}>Sonraki rakip</Copy></Action>
                </View>
              </View>
            </View>}
          </View>
          <View style={s.cockpit}>
            <View style={s.pedalColumn}>
              <Action accessibilityLabel="Gaz pedalı" accessibilityValue={{ text: throttle ? 'Basılı' : 'Bırakıldı' }} aria-pressed={throttle}
                disabled={race.phase !== 'race' && race.phase !== 'countdown'} style={[s.pedal, Platform.OS === 'web' && s.pedalWeb, throttle && s.pedalDown]}
                pressedStyle={s.cockpitPressed}
                onPointerDown={Platform.OS === 'web' ? ({ nativeEvent }) => {
                  if (nativeEvent.button === 0 && (race.phase === 'race' || race.phase === 'countdown')) {
                    pedalPointer.current = nativeEvent.pointerId;
                    setGas(true);
                  }
                } : undefined}
                onPressIn={Platform.OS !== 'web' ? () => setGas(true) : undefined}
                onPressOut={Platform.OS !== 'web' ? () => setGas(false) : undefined}>
                <Image source={throttle ? art.pedalPressed : art.pedal} style={s.pedalModel} contentFit="contain"
                  accessible={false} transition={reduced ? 0 : 60} />
                <Copy style={s.controlText}>GAZ</Copy>
              </Action>
            </View>
            <View style={s.instrument}>
              <View style={s.gauge} accessibilityLabel={`${revs} devir`}>
                {dials.map((tick) => <View key={tick} style={[s.tickTurn, { transform: [{ rotate: `${-126 + tick * 15.75}deg` }] }]}>
                  <View style={[s.tick, tick * 500 >= lowRpm && tick * 500 <= highRpm ? s.tickGood : tick * 500 > highRpm ? s.tickRed : undefined]} />
                </View>)}
                <View style={[s.needleTurn, { transform: [{ rotate: `${-126 + revs / 8000 * 252}deg` }] }]}>
                  <View style={s.needle} />
                </View>
                <View style={s.reading}>
                  <Copy testID="drag-speed" style={s.speed}>{Math.round(race.speed)}</Copy>
                  <Copy style={s.unit}>km/sa</Copy>
                </View>
              </View>
              <Copy style={s.rev} testID="drag-rpm">{revs} dev/dk</Copy>
            </View>
            <View style={s.gearColumn}>
              <View style={[s.shiftBay, automatic && s.autoBay]}>
                {automatic ? <><Copy style={s.drive}>D</Copy><Copy style={s.automatic}>OTOMATİK</Copy></> : <>
                  <Image source={race.lever <= 0 || reduced ? art.shifter : race.shiftDirection > 0 ? art.shiftUp : art.shiftDown}
                    style={s.shifterModel} contentFit="contain" accessible={false} transition={reduced ? 0 : 55} />
                  <View style={s.shiftButtons}>
                    {([1, -1] as const).map((direction) => (
                      <Action key={direction} accessibilityLabel={direction > 0 ? 'Vites yükselt' : 'Vites düşür'}
                        disabled={race.phase !== 'race' || (direction > 0 ? race.gear === 5 : race.gear === 1)}
                        style={[s.gearButton, direction > 0 && inBand && s.shiftReady]} onPress={() => {
                          pushCode(`vites = vites ${direction > 0 ? '+ 1' : '- 1'}`, `${Math.round(race.speed)} km/sa`);
                          setRace((previous) => shift(previous, direction, throttle));
                        }}>
                        <Feather name={direction > 0 ? 'chevron-up' : 'chevron-down'} size={22} color={c.ink} />
                      </Action>
                    ))}
                  </View>
                </>}
              </View>
              <Copy testID="drag-gear" style={s.gear}>Vites {race.gear}</Copy>
            </View>
          </View>
          <Copy accessibilityLiveRegion="polite" style={[s.hint, race.nitro > 0 && s.nitroText]}>
            {race.messageTime > 0 ? race.message : race.phase === 'race' && !automatic && inBand && race.gear < 5 ? 'Şimdi vites yükselt.'
              : automatic ? 'Gaza basılı tut. Vitesi araç değiştirir.' : Platform.OS === 'web' ? 'Gazı basılı tut. ↑ gaz, ← ve → vites.' : 'Gaza basılı tut. Devir yeşile gelince vites yükselt.'}
          </Copy>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Track({ race, width, height, reduced }: { race: Race; width: number; height: number; reduced: boolean }) {
  const tile = Math.max(width, height * 1.76);
  const carWidth = Math.min(width * .43, height * .75);
  const carX = width * .53 - carWidth / 2;
  const rivalX = Math.max(-carWidth * .55, Math.min(width - carWidth * .5, carX + (race.rivalX - race.x) * width / 94));
  const offset = reduced ? 0 : (race.sceneX * width * .014) % tile;
  const nitro = race.nitro > 0;
  const flicker = reduced ? 1 : .86 + .14 * Math.sin(race.nitro * 48);
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">
    {[0, 1].map((index) => <Image key={index} accessible={false} source={art.background} contentFit="fill"
      style={{ position: 'absolute', top: 0, left: index * tile - offset, width: tile + 1, height }} />)}
    <View style={s.trackShade} />
    {race.x > 0 && (race.x < 12 || race.x > distance - 21) && <View style={[s.finishStripe, {
      left: race.x < 12 ? width * .54 - race.x * width * .014 : width * .54 + (distance - race.x) * width * .014,
    }]} />}
    <Image source={race.car === 'hatchback' ? art.sport : art.hatchback} accessible={false} contentFit="contain" contentPosition="bottom"
      style={{ position: 'absolute', width: carWidth * .89, height: carWidth * .46, left: rivalX, bottom: height * .405 }} />
    {race.speed > 18 && !reduced && <Image source={art.smoke} accessible={false} contentFit="contain" tintColor="#9CB3C8"
      style={{ position: 'absolute', width: carWidth * .34, height: carWidth * .15, left: carX - carWidth * .24, bottom: height * .25,
        opacity: .25, transform: [{ translateX: -((race.x * 12) % 17) }] }} />}
    {nitro && <Image testID="nitro-flame" source={art.nitro} accessible={false} contentFit="contain" tintColor="#58F6FF"
      style={{ position: 'absolute', width: carWidth * .65, height: carWidth * .2, left: carX - carWidth * .59, bottom: height * .252,
        opacity: flicker * Math.min(1, .5 + race.nitro / nitroSeconds), transform: [{ scaleX: flicker }] }} />}
    <Image source={art[race.car]} accessible={false} contentFit="contain" contentPosition="bottom"
      style={{ position: 'absolute', width: carWidth, height: carWidth * .53, left: carX, bottom: height * .244 }} />
    {nitro && <View style={s.nitroWash} />}
  </View>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  scroll: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9 },
  desk: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  headerIcon: { width: 46, borderRadius: 12, alignItems: 'center', backgroundColor: c.panel },
  titleWrap: { flex: 1 },
  title: { color: c.ink, fontFamily: fonts.black, fontSize: 27, lineHeight: 32, letterSpacing: -.5 },
  subtitle: { color: c.muted, fontFamily: fonts.extraBold, fontSize: 13 },
  scene: { borderRadius: 15, backgroundColor: c.panel, overflow: 'hidden' },
  trackShade: { ...StyleSheet.absoluteFill, backgroundColor: '#121E2B2C' },
  finishStripe: { position: 'absolute', top: '51%', bottom: '25%', width: 5, backgroundColor: c.ink },
  nitroWash: { ...StyleSheet.absoluteFill, backgroundColor: '#28D4E221', borderWidth: 2, borderColor: '#5AE5EF9C' },
  raceHud: { position: 'absolute', top: 10, left: 12, right: 12, flexDirection: 'row', gap: 10, alignItems: 'center' },
  progress: { height: 19, backgroundColor: '#111C2CE5', flex: 1, borderRadius: 7, paddingHorizontal: 4 },
  warning: { position: 'absolute', top: 38, alignSelf: 'center', paddingVertical: 5, paddingHorizontal: 13,
    backgroundColor: c.page, borderRadius: 8, borderWidth: 1, borderColor: c.amber },
  warningText: { color: c.amber, fontFamily: fonts.black, fontSize: 15, fontVariant: ['tabular-nums'] },
  midpoint: { position: 'absolute', left: '50%', top: 3, bottom: 3, width: 1, backgroundColor: c.muted },
  marker: { position: 'absolute', width: 10, height: 4, marginLeft: -4, borderRadius: 2 },
  markerRival: { top: 4, backgroundColor: c.aqua },
  markerPlayer: { bottom: 4, backgroundColor: c.amber },
  clock: { backgroundColor: '#111C2CE5', color: c.ink, fontFamily: fonts.black, fontVariant: ['tabular-nums'], paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: c.amber, borderRadius: 9 },
  primaryLabel: { fontFamily: fonts.black, color: c.page, fontSize: 15 },
  countdown: { color: c.amber, fontFamily: fonts.black, fontSize: 56, textShadowColor: '#111721', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 12 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#111A27A8', justifyContent: 'center', alignItems: 'center', padding: 10 },
  event: { width: '100%', maxWidth: 362, gap: 7, borderWidth: 1, borderColor: c.aqua, backgroundColor: c.panel, borderRadius: 14, padding: 12 },
  eventHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventTitle: { color: c.aqua, fontFamily: fonts.black, fontSize: 24 },
  seconds: { color: c.amber, fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
  eventText: { color: c.ink, fontSize: 15 },
  code: { color: c.ink, backgroundColor: c.page, borderRadius: 7, padding: 8, fontSize: 15, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  garage: { flexDirection: 'row', gap: 8, paddingBottom: 3 },
  carChoice: { alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: c.line, backgroundColor: c.panel, paddingVertical: 7 },
  carSelected: { borderColor: c.amber, backgroundColor: '#3E3022' },
  garageCar: { width: '86%', height: 33, marginBottom: 3 },
  carLabel: { color: c.ink, fontFamily: fonts.black, fontSize: 13 },
  carTransmission: { color: c.muted, fontFamily: fonts.extraBold, fontSize: 11 },
  codeOptions: { gap: 4 },
  codeOption: { minHeight: 38, paddingHorizontal: 9, justifyContent: 'center', borderWidth: 1, borderRadius: 8, borderColor: '#AC814B', backgroundColor: '#FFCB79' },
  optionCode: { color: c.page, fontSize: 15, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  automatic: { color: c.amber, fontFamily: fonts.black, fontSize: 10, textAlign: 'center' },
  options: { flexDirection: 'row', gap: 6 },
  option: { flex: 1, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: c.amber },
  cockpit: { backgroundColor: c.panel, borderRadius: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 9, gap: 5 },
  pedalColumn: { flex: 1, alignItems: 'center' },
  pedal: { height: 125, width: '100%', maxWidth: 152, borderRadius: 12, borderWidth: 1,
    borderColor: c.line, backgroundColor: '#151F2C', alignItems: 'center', justifyContent: 'center', gap: 3 },
  pedalWeb: { touchAction: 'none' } as ViewStyle,
  pedalDown: { borderColor: c.aqua, backgroundColor: '#163637' },
  cockpitPressed: { opacity: 1 },
  pedalModel: { width: '91%', height: 90 },
  controlText: { color: c.ink, fontFamily: fonts.black, fontSize: 13, letterSpacing: 1 },
  instrument: { alignItems: 'center' },
  gauge: { height: 121, width: 121, borderRadius: 61, backgroundColor: c.page, borderColor: c.line, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tickTurn: { position: 'absolute', width: 112, height: 112, alignItems: 'center' },
  tick: { height: 8, width: 2, borderRadius: 1, backgroundColor: '#AAB7C6' },
  tickGood: { backgroundColor: c.aqua, width: 3, height: 10 },
  tickRed: { backgroundColor: '#FF8C71', width: 3, height: 10 },
  needleTurn: { position: 'absolute', width: 94, height: 94, alignItems: 'center' },
  needle: { height: 18, width: 3, borderRadius: 2, backgroundColor: c.amber },
  reading: { alignItems: 'center', justifyContent: 'center' },
  speed: { color: c.ink, fontFamily: fonts.black, fontVariant: ['tabular-nums'], fontSize: 34, lineHeight: 39 },
  unit: { color: c.muted, fontSize: 12 },
  rev: { color: c.muted, fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'], fontSize: 12, marginTop: 3 },
  gearColumn: { flex: 1.22, minWidth: 0, alignItems: 'center', gap: 3 },
  shiftBay: { height: 108, width: '100%', maxWidth: 176, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 4, gap: 3, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: '#151F2C' },
  autoBay: { flexDirection: 'column', gap: 0, justifyContent: 'center' },
  drive: { color: c.aqua, fontFamily: fonts.black, fontSize: 46, lineHeight: 52 },
  shifterModel: { flex: 1, height: 98 },
  shiftButtons: { gap: 4 },
  gearButton: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#2B3C53',
    borderRadius: 9, borderWidth: 1, borderColor: '#73849B' },
  shiftReady: { backgroundColor: '#1A655C', borderColor: c.aqua },
  gear: { color: c.ink, fontFamily: fonts.black, fontSize: 14 },
  hint: { color: c.muted, fontFamily: fonts.extraBold, fontSize: 14, textAlign: 'center' },
  nitroText: { color: c.aqua },
});
