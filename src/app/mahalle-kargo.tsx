import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameReviewLink, useGameReview } from '../components/GameReview';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LifeQuestion } from '../components/LifeQuestion';
import { PaperRouteCanvas, playCargoSfx } from '../components/PaperRouteCanvas';
import { Action, Copy } from '../components/ui';
import {
  answerCargoQuestion,
  cargoLesson,
  cargoQuestion,
  newPaperRoute,
  startPaperRoute,
  stepPaperRoute,
  throwPaper,
  type RouteInput,
  type RouteState,
} from '../data/cargo';
import { fonts } from '../theme';
import { useSession } from '../SessionProvider';

const theme = {
  page: '#18242C',
  panel: '#23333E',
  ink: '#F8FAFC',
  muted: '#C3D3DF',
  line: '#3D5363',
  accent: '#FFD052',
  accentInk: '#1E252B',
  drift: '#E84C22',
  driftInk: '#FFFFFF',
  pad: '#2D414F',
} as const;

export default function CargoScreen() {
  const learning = useArcadeLesson(cargoLesson, 'Rotaya çık');
  const foreground = useGameForeground();
  if (learning.intro) return learning.intro;
  return <PaperRouteGame active={foreground && !learning.paused} review={learning.review} remember={learning.remember} />;
}

function PaperRouteGame({ active, review, remember }: { active: boolean; review: ReactNode; remember: () => void }) {
  const { addPoints } = useSession();
  const rewardedRef = useRef(false);
  const viewport = useWindowDimensions();
  const reduced = useReducedLessonMotion();
  const width = Math.max(280, Math.min(980, viewport.width - 20));
  const compact = viewport.width < 520;
  const height = Math.max(260, Math.min(540, Math.round(width * (compact ? 0.82 : 0.62)), viewport.height - 260));

  const stateRef = useRef<RouteState>(newPaperRoute());
  const inputRef = useRef<RouteInput>({ throttle: false, brake: false, left: false, right: false, drift: false });
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const [ui, setUi] = useState(() => snapshotUi(newPaperRoute()));
  const analysis = useGameReview(active && ui.phase === 'question');

  const syncUi = useCallback((next: RouteState) => {
    setUi((prev) => {
      if (
        prev.phase === next.phase &&
        prev.delivered === next.delivered &&
        prev.score === next.score &&
        prev.driftCount === next.driftCount &&
        prev.driftDeliveries === next.driftDeliveries &&
        prev.wrongAnswer === next.wrongAnswer
      ) {
        return prev;
      }
      return snapshotUi(next);
    });
  }, []);

  const flushSfx = useCallback((state: RouteState) => {
    if (!state.sfxQueue.length) return;
    for (const ev of state.sfxQueue) playCargoSfx(ev, mutedRef.current);
    stateRef.current = { ...state, sfxQueue: [] };
  }, []);

  const handleStart = useCallback(() => {
    rewardedRef.current = false;
    analysis.reset();
    const fresh = startPaperRoute(newPaperRoute());
    stateRef.current = fresh;
    syncUi(fresh);
  }, [analysis, syncUi]);

  const handleReplay = useCallback(() => {
    rewardedRef.current = false;
    analysis.reset();
    const fresh = startPaperRoute(newPaperRoute());
    stateRef.current = fresh;
    syncUi(fresh);
  }, [analysis, syncUi]);

  const handleThrow = useCallback((worldPoint?: { x: number; z: number }) => {
    const next = throwPaper(stateRef.current, worldPoint);
    stateRef.current = next;
    flushSfx(next);
    syncUi(next);
  }, [flushSfx, syncUi]);

  // Physics loop (runs while active and phase === 'run')
  useEffect(() => {
    if (!active || ui.phase !== 'run') return;
    let last = performance.now();
    let raf = 0;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = stepPaperRoute(stateRef.current, inputRef.current, dt);
      stateRef.current = next;
      flushSfx(next);
      syncUi(next);
      if (next.phase === 'run') raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, ui.phase, flushSfx, syncUi]);

  // Web keyboard controls: WASD / Arrows, Space / Shift = Drift, F / E / Enter = Throw
  useEffect(() => {
    if (Platform.OS !== 'web' || ui.phase !== 'run' || !active) return;

    function setKey(code: string, down: boolean, ev: KeyboardEvent) {
      let handled = true;
      if (code === 'ArrowUp' || code === 'KeyW') inputRef.current.throttle = down;
      else if (code === 'ArrowDown' || code === 'KeyS') inputRef.current.brake = down;
      else if (code === 'ArrowLeft' || code === 'KeyA') inputRef.current.left = down;
      else if (code === 'ArrowRight' || code === 'KeyD') inputRef.current.right = down;
      else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.drift = down;
      else if (down && !ev.repeat && (code === 'KeyF' || code === 'KeyE' || code === 'Enter')) {
        handleThrow();
      } else {
        handled = false;
      }
      if (handled) ev.preventDefault();
    }

    const onKeyDown = (ev: KeyboardEvent) => setKey(ev.code, true, ev);
    const onKeyUp = (ev: KeyboardEvent) => setKey(ev.code, false, ev);
    const clearKeys = () => {
      inputRef.current = { throttle: false, brake: false, left: false, right: false, drift: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      clearKeys();
    };
  }, [active, ui.phase, handleThrow]);

  function setHold(key: keyof RouteInput, down: boolean) {
    inputRef.current[key] = down;
  }

  const ended = ui.phase === 'won' || ui.phase === 'lost';
  useEffect(() => {
    if (ended && ui.score > 0 && !rewardedRef.current) {
      rewardedRef.current = true;
      void addPoints('mahalle-kargo', Math.min(5000, ui.score), 'Mahalle Kargo turu');
    }
  }, [ended, ui.score, addPoints]);

  return (
    <SafeAreaView style={s.page}>
      <StatusBar style="light" />
      {Platform.OS === 'web' && (
        <style>{`[role="button"]:focus-visible { outline: 3px solid ${theme.accent}; outline-offset: 2px; }`}</style>
      )}
      {review}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={[s.shell, { width: '100%', maxWidth: width }]}>
            <View style={s.header}>
              <Action accessibilityLabel="Oyunlar" style={s.iconBtn} onPress={() => router.replace('/oyunlar')}>
                <Feather name="arrow-left" color={theme.ink} size={21} />
              </Action>

              <View style={s.heading}>
                <Copy accessibilityRole="header" style={s.title}>Mahalle Kargo</Copy>
                <Copy style={s.subtitle}>Bisikletle drift at, 7 posta kutusuna gazete fırlat.</Copy>
              </View>

              <Action
                accessibilityLabel={muted ? 'Sesi aç' : 'Sesi kapat'}
                style={s.iconBtn}
                onPress={() => setMuted((v) => !v)}
              >
                <Feather name={muted ? 'volume-x' : 'volume-2'} color={theme.ink} size={20} />
              </Action>
            </View>

            <View style={s.topMeta}>
              <RememberLesson onPress={remember} ink={theme.accent} />
              <Copy style={s.controlsHint}>
                WASD veya Oklar: Sür, Boşluk: Drift, F veya Tık: Gazete At
              </Copy>
            </View>

            {ui.phase === 'question' && (
              <LifeQuestion
                record={analysis.record}
                prompt={cargoQuestion.prompt}
                code={cargoQuestion.code}
                answer={cargoQuestion.answer}
                hints={cargoQuestion.hints}
                feedback={cargoQuestion.feedback}
                resolve={(value) => {
                  const next = answerCargoQuestion(stateRef.current, value);
                  stateRef.current = next;
                  syncUi(next);
                }}
              />
            )}

            <View style={[s.stageWrap, { width, height }]}>
              <PaperRouteCanvas
                stateRef={stateRef}
                onThrow={handleThrow}
                width={width}
                height={height}
                reducedMotion={reduced}
              />

              {ui.phase === 'ready' && (
                <View style={s.overlay}>
                  <View style={s.dialog}>
                    <Copy accessibilityRole="header" style={s.dialogTitle}>Gazete Rotası</Copy>
                    <Copy style={s.dialogBody}>
                      Mahalledeki 7 posta kutusuna süre bitmeden gazete fırlat. Virajlarda drift atarak turbo doldur ve araçlardan kaç.
                    </Copy>
                    <Action accessibilityLabel="Turu başlat" onPress={handleStart} style={s.primaryBtn}>
                      <Feather name="play" size={18} color={theme.accentInk} />
                      <Copy style={s.primaryText}>Turu başlat</Copy>
                    </Action>
                  </View>
                </View>
              )}

              {ended && (
                <View style={s.overlay}>
                  <View style={s.dialog}>
                    <Copy accessibilityRole="header" style={s.dialogTitle}>
                      {ui.phase === 'won' ? 'Tüm gazeteler dağıldı!' : 'Tur bitti'}
                    </Copy>
                    <Copy style={s.dialogBody}>
                      {ui.phase === 'won'
                        ? `${ui.score} puan, ${ui.driftCount} drift turbo ve ${ui.driftDeliveries} drift teslimatı!`
                        : ui.wrongAnswer
                          ? 'Devam etmek için boş kutu şartında if anahtar kelimesini kullan.'
                          : `${ui.delivered} / 7 posta kutusuna gazete ulaştırdın.`}
                    </Copy>
                    <GameReviewLink answers={analysis.answers} />
                    <Action accessibilityLabel="Yeniden oyna" onPress={handleReplay} style={s.primaryBtn}>
                      <Feather name="rotate-ccw" size={18} color={theme.accentInk} />
                      <Copy style={s.primaryText}>Yeniden oyna</Copy>
                    </Action>
                  </View>
                </View>
              )}
            </View>

            {/* Touch & Mouse Arcade Pad */}
            <View style={[s.padRow, compact && s.padRowCompact]}>
              <View style={[s.padGroup, compact && s.padGroupCompact]}>
                <HoldButton label="Sol" icon="chevron-left" compact={compact} onChange={(d) => setHold('left', d)} />
                <HoldButton label="Sağ" icon="chevron-right" compact={compact} onChange={(d) => setHold('right', d)} />
                <HoldButton label="Fren" icon="chevron-down" compact={compact} onChange={(d) => setHold('brake', d)} />
              </View>

              <View style={[s.padGroup, compact && s.padGroupCompact]}>
                <HoldButton label="Gaz" icon="chevron-up" accent compact={compact} onChange={(d) => setHold('throttle', d)} />
                <HoldButton label="Drift" icon="wind" drift compact={compact} onChange={(d) => setHold('drift', d)} />
                <Action
                  accessibilityLabel="Gazete At"
                  onPress={() => handleThrow()}
                  disabled={ui.phase !== 'run'}
                  style={[s.throwBtn, compact && s.throwBtnCompact]}
                >
                  <Feather name="send" size={16} color={theme.accentInk} />
                  <Copy style={[s.throwLabel, compact && s.padLabelCompact]}>Gazete At</Copy>
                </Action>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HoldButton({
  label,
  icon,
  accent,
  drift,
  compact,
  onChange,
}: {
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  accent?: boolean;
  drift?: boolean;
  compact?: boolean;
  onChange: (down: boolean) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPressIn={() => onChange(true)}
      onPressOut={() => onChange(false)}
      style={({ pressed }) => [
        s.holdBtn,
        compact && s.holdBtnCompact,
        accent && s.holdAccent,
        drift && s.holdDrift,
        pressed && s.holdPressed,
        focused && Platform.OS === 'web' && s.holdFocused,
      ]}
    >
      <Feather
        name={icon}
        size={compact ? 16 : 18}
        color={accent ? theme.accentInk : drift ? theme.driftInk : theme.ink}
      />
      <Copy style={[s.holdLabel, compact && s.padLabelCompact, accent && s.holdLabelDark, drift && s.holdLabelWhite]}>
        {label}
      </Copy>
    </Pressable>
  );
}

function snapshotUi(state: RouteState) {
  return {
    phase: state.phase,
    delivered: state.delivered,
    score: state.score,
    driftCount: state.driftCount,
    driftDeliveries: state.driftDeliveries,
    wrongAnswer: state.wrongAnswer,
  };
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  scroll: { flexGrow: 1, width: '100%', paddingVertical: 12, paddingHorizontal: 10, alignItems: 'center' },
  shell: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: theme.panel,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { flex: 1, minWidth: 0 },
  title: { color: theme.ink, fontFamily: fonts.black, fontSize: 24, lineHeight: 28 },
  subtitle: { color: theme.muted, fontSize: 14, lineHeight: 19 },
  topMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  controlsHint: { color: theme.muted, fontFamily: fonts.bold, fontSize: 12 },
  stageWrap: { position: 'relative', maxWidth: '100%' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(13, 21, 27, 0.72)',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: theme.panel,
    borderWidth: 1.5,
    borderColor: theme.line,
    borderRadius: 18,
    padding: 20,
    gap: 12,
    alignItems: 'flex-start',
  },
  dialogTitle: { color: theme.ink, fontFamily: fonts.black, fontSize: 22, lineHeight: 27 },
  dialogBody: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: theme.accent,
  },
  primaryText: { color: theme.accentInk, fontFamily: fonts.black, fontSize: 15 },
  padRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  padRowCompact: { justifyContent: 'center', gap: 8 },
  padGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  padGroupCompact: { justifyContent: 'center', gap: 6 },
  holdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 48,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: theme.pad,
    borderWidth: 1.5,
    borderColor: theme.line,
  },
  holdBtnCompact: { minHeight: 44, paddingHorizontal: 10, gap: 4 },
  holdAccent: { backgroundColor: '#86E3CE', borderColor: '#56B8A3' },
  holdDrift: { backgroundColor: theme.drift, borderColor: '#B53412' },
  holdPressed: { opacity: 0.82, transform: [{ translateY: 2 }] },
  holdFocused: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: theme.accent, outlineOffset: 2 },
  holdLabel: { color: theme.ink, fontFamily: fonts.black, fontSize: 14 },
  padLabelCompact: { fontSize: 13 },
  holdLabelDark: { color: theme.accentInk },
  holdLabelWhite: { color: theme.driftInk },
  throwBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: theme.accent,
  },
  throwBtnCompact: { minHeight: 44, paddingHorizontal: 12, gap: 5 },
  throwLabel: { color: theme.accentInk, fontFamily: fonts.black, fontSize: 14 },
});
