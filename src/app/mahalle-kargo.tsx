import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams } from 'expo-router';
import { FrameIconButton, GameTopBar } from '../components/GameFrame';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CodeChallengeCard } from '../components/CodeChallengeCard';
import { GameReviewLink, useGameReview } from '../components/GameReview';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LiveCodeStrip, type LiveCodeEntry } from '../components/LiveCodeStrip';
import { PaperRouteCanvas, playCargoSfx } from '../components/PaperRouteCanvas';
import { Action, Copy } from '../components/ui';
import {
  applyCargoBoostReward,
  applyCargoRescueResult,
  applyCargoWarmupBonus,
  cargoLesson,
  formatCargoLiveCode,
  newPaperRoute,
  startPaperRoute,
  stepPaperRoute,
  throwPaper,
  type CargoLiveEvent,
  type RouteInput,
  type RouteState,
} from '../data/cargo';
import {
  difficultyMeta,
  parseDifficulty,
  pickQuestionForDifficulty,
  type CodingQuestion,
  type GameDifficulty,
  type SkillLevel,
} from '../data/questionBank';
import { fonts } from '../theme';
import { useSession } from '../SessionProvider';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

/** Sahne dışındaki çerçeve renkleri temadan gelir; oyunun kendi renkleri sabit kalır. */
function themePalette(t: AppPalette) {
  return {
    page: t.page,
    panel: t.surface,
    ink: t.ink,
    muted: t.muted,
    line: t.line,
    depth: t.depth,
    accent: t.accent,
    accentDepth: t.accentDepth,
    accentInk: t.onAccent,
    accentText: t.accentInk,
    drift: '#E84C22',
    driftInk: '#FFFFFF',
    pad: t.secondary,
  };
}
type ThemePalette = ReturnType<typeof themePalette>;

function useThemed() {
  const palette = useThemePalette();
  return useMemo(() => {
    const theme = themePalette(palette);
    return { theme, s: makeStyles(theme) };
  }, [palette]);
}

export default function CargoScreen() {
  const { zorluk } = useLocalSearchParams<{ zorluk?: string }>();
  const learning = useArcadeLesson(cargoLesson, 'Rotaya çık');
  const foreground = useGameForeground();
  if (learning.intro) return learning.intro;
  return (
    <PaperRouteGame
      active={foreground && !learning.paused}
      review={learning.review}
      remember={learning.remember}
      initialDifficulty={parseDifficulty(zorluk)}
    />
  );
}

function PaperRouteGame({
  active,
  review,
  remember,
  initialDifficulty,
}: {
  active: boolean;
  review: ReactNode;
  remember: () => void;
  initialDifficulty: GameDifficulty;
}) {
  const { theme, s } = useThemed();
  const { mode } = useAppTheme();
  const { addPoints } = useSession();
  const rewardedRef = useRef(false);
  const viewport = useWindowDimensions();
  const reduced = useReducedLessonMotion();
  const width = Math.max(280, Math.min(980, viewport.width - 20));
  const compact = viewport.width < 520;
  const height = Math.max(280, Math.min(540, Math.round(width * (compact ? 0.98 : 0.62)), viewport.height - 230));

  const stateRef = useRef<RouteState>(newPaperRoute());
  const inputRef = useRef<RouteInput>({ throttle: false, brake: false, left: false, right: false, drift: false });
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const [difficulty, setDifficulty] = useState<GameDifficulty>(initialDifficulty);
  const difficultyRef = useRef<GameDifficulty>(initialDifficulty);
  const seenQuestionIdsRef = useRef<string[]>([]);
  const liveIdRef = useRef(0);
  const lastDriftLogRef = useRef(-10);
  const lowTimeLoggedRef = useRef(false);

  const [liveEntries, setLiveEntries] = useState<LiveCodeEntry[]>([]);
  const [modalChallenge, setModalChallenge] = useState<{ mode: 'warmup' | 'boost'; question: CodingQuestion } | null>(null);
  const [rescueQuestion, setRescueQuestion] = useState<CodingQuestion | null>(null);
  const [boostUsed, setBoostUsed] = useState(false);

  const liveCodeLevel: SkillLevel = difficulty === 'kolay' ? 1 : difficulty === 'orta' ? 2 : 3;

  const selectDifficulty = useCallback((nextDiff: GameDifficulty) => {
    difficultyRef.current = nextDiff;
    setDifficulty(nextDiff);
    seenQuestionIdsRef.current = [];
  }, []);

  const pushLiveCode = useCallback((event: CargoLiveEvent, snapshot: RouteState) => {
    const lv: SkillLevel = difficultyRef.current === 'kolay' ? 1 : difficultyRef.current === 'orta' ? 2 : 3;
    const formatted = formatCargoLiveCode(event, snapshot, lv);
    const id = ++liveIdRef.current;
    setLiveEntries((prev) => [...prev.slice(-5), { id, ...formatted }]);
  }, []);

  const nextQuestion = useCallback((diffOverride?: GameDifficulty) => {
    const picked = pickQuestionForDifficulty('donguler_kosullar', diffOverride ?? difficultyRef.current, seenQuestionIdsRef.current);
    seenQuestionIdsRef.current = [...seenQuestionIdsRef.current.slice(-6), picked.id];
    return picked;
  }, []);

  const [ui, setUi] = useState(() => snapshotUi(newPaperRoute()));
  const analysis = useGameReview(active && (ui.phase === 'question' || modalChallenge !== null));

  const syncUi = useCallback((next: RouteState) => {
    if (next.phase === 'question') {
      setRescueQuestion((prev) => prev ?? nextQuestion());
    }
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
  }, [nextQuestion]);

  const flushSfx = useCallback((state: RouteState) => {
    if (!state.sfxQueue.length) return;
    for (const ev of state.sfxQueue) {
      playCargoSfx(ev, mutedRef.current);
      pushLiveCode(ev, state);
    }
    stateRef.current = { ...state, sfxQueue: [] };
  }, [pushLiveCode]);

  const beginRound = useCallback((withWarmupBonus: boolean) => {
    rewardedRef.current = false;
    lastDriftLogRef.current = -10;
    lowTimeLoggedRef.current = false;
    setBoostUsed(false);
    setRescueQuestion(null);
    setModalChallenge(null);
    let fresh = startPaperRoute(newPaperRoute());
    const initEvent: CargoLiveEvent = withWarmupBonus ? 'warmup' : 'start';
    if (withWarmupBonus) {
      fresh = applyCargoWarmupBonus(fresh);
    }
    const lv: SkillLevel = difficultyRef.current === 'kolay' ? 1 : difficultyRef.current === 'orta' ? 2 : 3;
    const formatted = formatCargoLiveCode(initEvent, fresh, lv);
    setLiveEntries([{ id: ++liveIdRef.current, ...formatted }]);
    stateRef.current = fresh;
    syncUi(fresh);
  }, [syncUi]);

  const handleStart = useCallback(() => {
    analysis.reset();
    beginRound(false);
  }, [analysis, beginRound]);

  const handleWarmupStart = useCallback(() => {
    analysis.reset();
    setModalChallenge({ mode: 'warmup', question: nextQuestion() });
  }, [analysis, nextQuestion]);

  const handleOpenBoost = useCallback(() => {
    if (ui.phase !== 'run' || boostUsed || modalChallenge) return;
    inputRef.current = { throttle: false, brake: false, left: false, right: false, drift: false };
    setModalChallenge({ mode: 'boost', question: nextQuestion() });
  }, [ui.phase, boostUsed, modalChallenge, nextQuestion]);

  const handleReplay = useCallback(() => {
    analysis.reset();
    beginRound(false);
  }, [analysis, beginRound]);

  const handleThrow = useCallback((worldPoint?: { x: number; z: number }) => {
    if (modalChallenge) return;
    const next = throwPaper(stateRef.current, worldPoint);
    stateRef.current = next;
    flushSfx(next);
    syncUi(next);
  }, [modalChallenge, flushSfx, syncUi]);

  // Physics loop (runs while active, phase === 'run', and no challenge modal is open)
  useEffect(() => {
    if (!active || ui.phase !== 'run' || modalChallenge !== null) return;
    let last = performance.now();
    let raf = 0;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = stepPaperRoute(stateRef.current, inputRef.current, dt);
      stateRef.current = next;

      if (next.bike.drifting && next.elapsed - lastDriftLogRef.current >= 1.35) {
        lastDriftLogRef.current = next.elapsed;
        pushLiveCode('driftStart', next);
      }
      if (!lowTimeLoggedRef.current && next.timeLeft > 0 && next.timeLeft <= 14) {
        lowTimeLoggedRef.current = true;
        pushLiveCode('lowTime', next);
      }

      flushSfx(next);
      syncUi(next);
      if (next.phase === 'run') raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, ui.phase, modalChallenge, flushSfx, pushLiveCode, syncUi]);

  // Web keyboard controls: WASD / Arrows, Space / Shift = Drift, F / E / Enter = Throw
  useEffect(() => {
    if (Platform.OS !== 'web' || ui.phase !== 'run' || !active || modalChallenge !== null) return;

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
  }, [active, ui.phase, modalChallenge, handleThrow]);

  function handleModalResolve(passed: boolean) {
    const current = modalChallenge;
    setModalChallenge(null);
    if (!current) return;
    if (current.mode === 'warmup') {
      beginRound(passed);
      return;
    }
    if (current.mode === 'boost') {
      setBoostUsed(true);
      if (passed) {
        const next = applyCargoBoostReward(stateRef.current, true);
        stateRef.current = next;
        pushLiveCode('boostCode', next);
        syncUi(next);
      }
    }
  }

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
    <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<>
        <RememberLesson onPress={remember} />
        <FrameIconButton icon={muted ? 'volume-x' : 'volume-2'} label={muted ? 'Sesi aç' : 'Sesi kapat'} onPress={() => setMuted((v) => !v)} />
      </>} />
      {Platform.OS === 'web' && (
        <style>{`[role="button"]:focus-visible { outline: 3px solid ${theme.accentText}; outline-offset: 2px; }`}</style>
      )}
      {review}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={[s.shell, { width: '100%', maxWidth: width }]}>
            <View style={s.header}>
              <View style={s.heading}>
                <Copy accessibilityRole="header" style={s.title}>Mahalle Kargo</Copy>
                <Copy style={s.subtitle}>Bisikletle drift at, 7 posta kutusuna gazete fırlat.</Copy>
              </View>
            </View>

            <View style={s.topMeta}>
              <View style={s.metaLeft}>
                <View style={s.skillPill}>
                  <Copy style={s.skillPillText}>
                    {`${difficultyMeta(difficulty).label} · ${difficultyMeta(difficulty).short}`}
                  </Copy>
                </View>
              </View>
              {ui.phase === 'run' && !boostUsed && !modalChallenge ? (
                <Action
                  accessibilityLabel="Kodla Turbo Aç"
                  onPress={handleOpenBoost}
                  style={s.boostBtn}
                >
                  <Feather name="zap" size={14} color={theme.accentInk} />
                  <Copy style={s.boostBtnText}>Kodla Turbo Aç</Copy>
                </Action>
              ) : (
                <Copy style={s.controlsHint}>
                  WASD veya Oklar: Sür, Boşluk: Drift, F veya Tık: Gazete At
                </Copy>
              )}
            </View>

            <View style={[s.stageWrap, { width, height }]}>
              <PaperRouteCanvas
                stateRef={stateRef}
                onThrow={handleThrow}
                width={width}
                height={height}
                reducedMotion={reduced}
              />

              {ui.phase === 'run' && !modalChallenge && (
                <LiveCodeStrip
                  entries={liveEntries}
                  level={liveCodeLevel}
                  compact={compact}
                  rightOffset={58}
                />
              )}

              {modalChallenge && (
                <View style={s.overlay}>
                  <ScrollView
                    style={s.overlayScroller}
                    contentContainerStyle={s.overlayScrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                  >
                    <CodeChallengeCard
                      key={modalChallenge.question.id}
                      question={modalChallenge.question}
                      mode={modalChallenge.mode}
                      liveContext={`Teslimat: ${ui.delivered} / 7 posta kutusu · Puan: ${ui.score}`}
                      compact={compact}
                      record={analysis.record}
                      onCancel={() => setModalChallenge(null)}
                      onResolve={handleModalResolve}
                    />
                  </ScrollView>
                </View>
              )}

              {ui.phase === 'question' && rescueQuestion && (
                <View style={s.overlay}>
                  <ScrollView
                    style={s.overlayScroller}
                    contentContainerStyle={s.overlayScrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                  >
                    <CodeChallengeCard
                      key={`rescue-${rescueQuestion.id}`}
                      question={rescueQuestion}
                      mode="rescue"
                      liveContext={`Teslimat: ${ui.delivered} / 7 posta kutusu · Puan: ${ui.score}`}
                      compact={compact}
                      record={analysis.record}
                      onResolve={(passed) => {
                        const next = applyCargoRescueResult(stateRef.current, passed);
                        stateRef.current = next;
                        setRescueQuestion(null);
                        syncUi(next);
                      }}
                    />
                  </ScrollView>
                </View>
              )}

              {ui.phase === 'ready' && !modalChallenge && (
                <View style={s.overlay}>
                  <View style={s.dialog}>
                    <View style={s.diffPickerRow}>
                      {(['kolay', 'orta', 'zor'] as const).map((diffId) => {
                        const activeDiff = difficulty === diffId;
                        return (
                          <Action
                            key={diffId}
                            accessibilityLabel={`Zorluk: ${difficultyMeta(diffId).label}`}
                            onPress={() => selectDifficulty(diffId)}
                            style={[s.diffChip, activeDiff && s.diffChipActive]}
                          >
                            <Copy style={[s.diffChipText, activeDiff && s.diffChipTextActive]}>
                              {difficultyMeta(diffId).label}
                            </Copy>
                          </Action>
                        );
                      })}
                    </View>
                    <Copy accessibilityRole="header" style={s.dialogTitle}>Gazete Rotası</Copy>
                    <Copy style={s.dialogBody}>
                      Mahalledeki 7 posta kutusuna gazete fırlat. {difficultyMeta(difficulty).desc}
                    </Copy>
                    <View style={s.readyActions}>
                      <Action accessibilityLabel="Hazırlık Koduyla Başla" onPress={handleWarmupStart} style={s.primaryBtn}>
                        <Feather name="code" size={17} color={theme.accentInk} />
                        <Copy style={s.primaryText}>Hazırlık Koduyla Başla (+Turbo)</Copy>
                      </Action>
                      <Action accessibilityLabel="Turu başlat" onPress={handleStart} style={s.secondaryBtn}>
                        <Feather name="play" size={16} color={theme.ink} />
                        <Copy style={s.secondaryText}>Doğrudan Başla</Copy>
                      </Action>
                    </View>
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
                          ? 'Devam etmek için kod sorusunu doğru çözmen gerekiyordu.'
                          : `${ui.delivered} / 7 posta kutusuna gazete ulaştırdın.`}
                    </Copy>
                    <GameReviewLink answers={analysis.answers} codeLog={liveEntries} />
                    <View style={s.readyActions}>
                      <Action accessibilityLabel="Hazırlık Koduyla Yeniden Oyna" onPress={handleWarmupStart} style={s.primaryBtn}>
                        <Feather name="code" size={17} color={theme.accentInk} />
                        <Copy style={s.primaryText}>Kodla Yeniden Oyna</Copy>
                      </Action>
                      <Action accessibilityLabel="Yeniden oyna" onPress={handleReplay} style={s.secondaryBtn}>
                        <Feather name="rotate-ccw" size={16} color={theme.ink} />
                        <Copy style={s.secondaryText}>Doğrudan Oyna</Copy>
                      </Action>
                    </View>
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
  const { theme, s } = useThemed();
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

const makeStyles = (theme: ThemePalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  scroll: { flexGrow: 1, width: '100%', paddingTop: 16, paddingBottom: 24, paddingHorizontal: 10, alignItems: 'center' },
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
  title: { color: theme.ink, fontFamily: fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  subtitle: { color: theme.muted, fontSize: 14, lineHeight: 19 },
  topMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metaLeft: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  skillPill: { backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  skillPillText: { color: theme.accentText, fontFamily: fonts.extraBold, fontSize: 12 },
  boostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: theme.accent,
  },
  boostBtnText: { color: theme.accentInk, fontFamily: fonts.black, fontSize: 12 },
  controlsHint: { color: theme.muted, fontFamily: fonts.bold, fontSize: 12 },
  stageWrap: { position: 'relative', maxWidth: '100%' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(13, 21, 27, 0.72)',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    zIndex: 10,
  },
  overlayScroller: {
    width: '100%',
    maxHeight: '100%',
  },
  overlayScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: theme.panel,
    borderWidth: 1.5,
    borderColor: theme.line,
    borderRadius: 18,
    padding: 20,
    gap: 12,
    alignItems: 'flex-start',
  },
  diffPickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  diffChip: {
    backgroundColor: theme.pad,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  diffChipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  diffChipText: { color: theme.ink, fontFamily: fonts.bold, fontSize: 12 },
  diffChipTextActive: { color: theme.accentInk, fontFamily: fonts.black },
  readyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dialogTitle: { color: theme.ink, fontFamily: fonts.black, fontSize: 22, lineHeight: 27 },
  dialogBody: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.accent,
  },
  primaryText: { color: theme.accentInk, fontFamily: fonts.black, fontSize: 14 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.pad,
    borderWidth: 1,
    borderColor: theme.line,
  },
  secondaryText: { color: theme.ink, fontFamily: fonts.bold, fontSize: 14 },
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
