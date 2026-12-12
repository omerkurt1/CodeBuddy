import { GameReviewLink } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ArcadeButton, ArcadeScreen, useArcadeStyles } from '../components/Arcade';
import { DanceStage, danceFrames } from '../components/DanceStage';
import { useGameLesson, useReducedLessonMotion } from '../components/LessonIntro';
import { Action, Copy } from '../components/ui';
import { danceBeatMs, danceLabels, type DanceCommand } from '../data/dance';
import { DANCE_GAME_ID } from '../data/storage';
import { fonts } from '../theme';

const accent = '#c3ec88';
const moves = ['giris', 'ayak_oyunu', 'final_pozu'] as const;
const moveColors = { giris: '#fbad72', ayak_oyunu: '#8cdcfc', final_pozu: '#dbbcff' };
const labels = { ...danceLabels, giris: 'Selam' };
const portraits = {
  giris: require('../../assets/dance/xbot-card-intro.webp'),
  ayak_oyunu: require('../../assets/dance/xbot-card-footwork.webp'),
  final_pozu: require('../../assets/dance/xbot-card-finish.webp'),
};
const phraseMs = danceBeatMs * 2;

type Box = { x: number; y: number; width: number; height: number };

export default function DanceScreen() {
  const s = useArcadeStyles();
  const { width } = useWindowDimensions();
  const { intro, completed, completeDemo } = useGameLesson('dans-dongusu', DANCE_GAME_ID);
  const [slots, setSlots] = useState<(DanceCommand | undefined)[]>(Array(4).fill(undefined));
  const [selectedMove, setSelectedMove] = useState<DanceCommand>();
  const [selectedSlot, setSelectedSlot] = useState<number>();
  const [highlight, setHighlight] = useState<number>();
  const [dragging, setDragging] = useState(false);
  const [elapsed, setElapsed] = useState<number>();
  const [sound, setSound] = useState(true);
  const [played, setPlayed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const slotViews = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const slotBoxes = useRef<(Box | undefined)[]>([]);
  const started = useRef(0);
  const reduced = useReducedLessonMotion();
  const audio = useAudioPlayer(require('../../assets/dance/groove.wav'));
  const playing = elapsed !== undefined;
  const phrase = playing ? Math.floor(elapsed / phraseMs) : -1;
  const move = playing ? slots[phrase] : undefined;
  const frame = playing ? reduced ? Math.floor(danceFrames / 2) : Math.floor((elapsed % phraseMs) * danceFrames / phraseMs) : 0;

  useEffect(() => {
    return () => { audio.pause(); };
  }, [audio]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const next = Date.now() - started.current;
      if (next < phraseMs * 4) { setElapsed(next); return; }
      clearInterval(timer);
      audio.pause();
      void audio.seekTo(0).catch(() => {});
      setElapsed(undefined);
      setPlayed(true);
      if (!completed) void completeDemo(DANCE_GAME_ID).catch(() => setSaveFailed(true));
    }, 28);
    return () => clearInterval(timer);
  }, [playing, audio, completed, completeDemo]);

  function place(move: DanceCommand, index: number) {
    setSlots((value) => value.map((slot, i) => i === index ? move : slot));
    setSelectedMove(undefined);
    setSelectedSlot(undefined);
    setPlayed(false);
  }

  function chooseMove(move: DanceCommand) {
    if (selectedSlot !== undefined) { place(move, selectedSlot); return; }
    setSelectedMove((value) => value === move ? undefined : move);
  }

  function chooseSlot(index: number) {
    if (selectedMove) { place(selectedMove, index); return; }
    if (selectedSlot !== undefined && selectedSlot !== index && slots[selectedSlot]) {
      const from = selectedSlot;
      setSlots((value) => value.map((slot, i) => i === index ? value[from] : i === from ? value[index] : slot));
      setSelectedSlot(undefined);
      setPlayed(false);
      return;
    }
    setSelectedSlot((value) => value === index ? undefined : index);
  }

  function measure() {
    slotBoxes.current = [];
    slotViews.current.forEach((view, i) => view?.measureInWindow((x, y, width, height) => {
      slotBoxes.current[i] = { x, y, width, height };
    }));
    setDragging(true);
  }

  function slotAt(x: number, y: number) {
    const i = slotBoxes.current.findIndex((box) => box && x >= box.x && x <= box.x + box.width
      && y >= box.y && y <= box.y + box.height);
    return i < 0 ? undefined : i;
  }

  function endDrag(move: DanceCommand, x: number, y: number) {
    const index = slotAt(x, y);
    if (index !== undefined) place(move, index);
    stopDrag();
  }

  function stopDrag() {
    setDragging(false);
    setHighlight(undefined);
  }

  async function play() {
    if (playing || slots.some((slot) => !slot)) return;
    setSaveFailed(false);
    setSelectedMove(undefined);
    setSelectedSlot(undefined);
    started.current = Date.now();
    setElapsed(0);
    if (sound) {
      await audio.seekTo(0).catch(() => {});
      if (Date.now() - started.current < phraseMs * 4) audio.play();
    }
  }

  if (intro) return intro;
  return <ArcadeScreen title="Dans Kombosu" instruction="Kartları sırala, X Bot müziğe senin hareketlerinle eşlik etsin."
    accent={accent} scrollEnabled={!dragging} sound={{ on: sound, toggle: () => {
      if (sound) audio.pause();
      else if (playing) void audio.seekTo((Date.now() - started.current) / 1000).then(() => audio.play()).catch(() => {});
      setSound(!sound);
    } }}>
    <View style={[styles.studio, width >= 820 && styles.studioWide]}>
      <View style={[s.stage, styles.stage, width >= 820 && styles.stageWide]}>
        <DanceStage command={move} frame={frame} />
        <Copy style={styles.live}>{move ? labels[move] + ' · ' + (Math.floor(elapsed! / danceBeatMs) + 1) + ' / 8'
          : played ? 'Kombo tamam!' : 'X Bot hazır'}</Copy>
      </View>
      <View style={styles.editor}>
        <Copy accessibilityRole="header" style={styles.label}>8 vuruşluk koreografi</Copy>
        <Copy style={styles.hint}>Kartı bir yuvaya sürükle veya ikisine sırayla dokun.</Copy>
        <View style={styles.slots}>
          {slots.map((slot, i) => <View key={i} collapsable={false} ref={(view) => { slotViews.current[i] = view; }} style={styles.slotWrap}>
            <Action accessibilityLabel={(i + 1) + '. yuva, ' + (slot ? labels[slot] : 'boş')} disabled={playing}
              onPress={() => chooseSlot(i)} accessibilityState={{ selected: selectedSlot === i }}
              style={[styles.slot, slot && { borderColor: moveColors[slot] }, (highlight === i || selectedSlot === i || phrase === i) && styles.activeSlot]}>
              <Copy style={styles.count}>{i * 2 + 1}–{i * 2 + 2}</Copy>
              {slot ? <Copy style={[styles.name, { color: moveColors[slot] }]}>{labels[slot]}</Copy>
                : <Feather name="plus" size={19} color="#adc3d3" />}
            </Action>
          </View>)}
        </View>
        <View style={styles.moves}>
          {moves.map((move) => <MoveTile key={move} move={move} disabled={playing} selected={selectedMove === move}
            onPress={() => chooseMove(move)} onGrab={measure} onHover={(x, y) => setHighlight(slotAt(x, y))}
            onDrop={(x, y) => endDrag(move, x, y)} onCancel={stopDrag} />)}
        </View>
        <View style={s.row}>
          <ArcadeButton label={playing ? 'Dans ediyor…' : 'Dansı oynat'} accent={accent} disabled={playing || slots.some((slot) => !slot)}
            onPress={() => { void play(); }} />
          <ArcadeButton label="Temizle" accent={accent} secondary disabled={playing || slots.every((slot) => !slot)}
            onPress={() => { setSlots(Array(4).fill(undefined)); setSelectedMove(undefined); setSelectedSlot(undefined); setPlayed(false); }} />
        </View>
      </View>
    </View>
    {played && <GameReviewLink answers={[]} detail="Dört hareketlik, sekiz vuruşluk koreografi tamamlandı."
      recap={`Bu turda sırasıyla ${slots.flatMap((slot) => slot ? [labels[slot]] : []).join(', ')} oynattın. Her hareket iki vuruş sürdü.`} />}
    {saveFailed && <Copy accessibilityRole="alert" style={s.text}>İlerleme kaydedilemedi. Dansı yeniden oynatıp tekrar deneyebilirsin.</Copy>}
  </ArcadeScreen>;
}

function MoveTile({ move, selected, disabled, onPress, onGrab, onHover, onDrop, onCancel }: {
  move: DanceCommand; selected: boolean; disabled: boolean; onPress: () => void; onGrab: () => void;
  onHover: (x: number, y: number) => void; onDrop: (x: number, y: number) => void; onCancel: () => void;
}) {
  const [offset] = useState(() => new Animated.ValueXY());
  const [moving, setMoving] = useState(false);
  const reset = () => { setMoving(false); offset.setValue({ x: 0, y: 0 }); };
  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, state) => !disabled && Math.hypot(state.dx, state.dy) > 6,
    onPanResponderGrant: () => { setMoving(true); onGrab(); },
    onPanResponderMove: (_, state) => { offset.setValue({ x: state.dx, y: state.dy }); onHover(state.moveX, state.moveY); },
    onPanResponderRelease: (_, state) => { reset(); onDrop(state.moveX, state.moveY); },
    onPanResponderTerminate: () => { reset(); onCancel(); },
    onPanResponderTerminationRequest: () => false,
  });

  return <View {...responder.panHandlers} style={[styles.tileWrap, moving && styles.moving]}>
    <Animated.View style={{ transform: offset.getTranslateTransform() }}>
      <Action disabled={disabled} onPress={onPress} accessibilityState={{ selected }}
        accessibilityLabel={labels[move]} style={[styles.tile, selected && { borderColor: moveColors[move] }]}>
        <Image source={portraits[move]} style={styles.portrait} contentFit="contain" accessible={false} />
        <Copy style={[styles.name, { color: moveColors[move] }]}>{labels[move]}</Copy>
      </Action>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  studio: { gap: 17 },
  studioWide: { flexDirection: 'row', alignItems: 'flex-start' },
  stage: { backgroundColor: '#211b3e', borderColor: '#584771' },
  stageWide: { flex: 1.22, minWidth: 0 },
  live: { backgroundColor: '#292344', paddingVertical: 7, paddingHorizontal: 12, color: '#ebf9f8', fontFamily: fonts.bold },
  // Koreografi editörü kod paneli gibi iki temada da koyu kalır.
  editor: { flex: 1, minWidth: 0, gap: 12, backgroundColor: '#1E2A20', borderRadius: 18, padding: 14 },
  slots: { flexDirection: 'row', gap: 5 },
  slotWrap: { flex: 1, minWidth: 0 },
  slot: { minHeight: 67, justifyContent: 'center', alignItems: 'center', gap: 2, borderRadius: 9, borderWidth: 1,
    borderStyle: 'dashed', borderColor: '#7792a3', backgroundColor: '#152735', paddingHorizontal: 2 },
  activeSlot: { borderColor: accent, borderStyle: 'solid', backgroundColor: '#304c43' },
  label: { color: '#eff9fb', fontFamily: fonts.black, fontSize: 20 },
  hint: { color: '#b7c5d8', fontSize: 13, lineHeight: 18, marginTop: -7 },
  portrait: { width: 48, height: 48 },
  count: { color: '#bbcdd6', fontSize: 12, fontFamily: fonts.bold },
  name: { fontSize: 13, lineHeight: 16, textAlign: 'center', fontFamily: fonts.black },
  moves: { flexDirection: 'row', gap: 6, zIndex: 1 },
  tileWrap: { flex: 1, minWidth: 0, ...{ touchAction: 'none' } },
  moving: { zIndex: 5, elevation: 5 },
  tile: { minHeight: 79, justifyContent: 'center', alignItems: 'center', gap: 3, borderRadius: 9,
    backgroundColor: '#233848', borderColor: '#466175', borderWidth: 1, paddingHorizontal: 3 },
});
