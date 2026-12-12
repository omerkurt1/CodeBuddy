import Feather from '@expo/vector-icons/Feather';
import { FrameIconButton, GameTopBar } from '../components/GameFrame';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Basket3DCanvas, playBasketSfx } from '../components/Basket3DCanvas';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { GameReviewLink, useGameReview } from '../components/GameReview';
import { RememberLesson, useArcadeLesson } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import {
  basketLesson,
  IDEAL_POWER,
  newBasketMatch,
  resolveBasketCode,
  shootBasket,
  startBasketMatch,
  stepBasket3D,
  TOTAL_ROUNDS,
  type BasketMatchState,
  type BasketMode,
} from '../data/basket3d';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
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
    detail: t.ribbon,
    orange: '#FF8C32',
    blue: '#38BDF8',
    green: t.success,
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

export default function BasketGame() {
  const learning = useArcadeLesson(basketLesson, 'Sahaya çık');
  if (learning.intro) return learning.intro;
  return <BasketCourt review={learning.review} remember={learning.remember} paused={learning.paused} />;
}

function BasketCourt({
  review,
  remember,
  paused,
}: {
  review: React.ReactNode;
  remember: () => void;
  paused: boolean;
}) {
  const { theme, s } = useThemed();
  const { mode } = useAppTheme();
  const { addPoints } = useSession();
  const viewport = useWindowDimensions();
  const compact = viewport.width < 520;
  const width = Math.max(280, Math.min(920, viewport.width - 20));
  const height = Math.max(290, Math.min(500, Math.round(width * (compact ? 0.9 : 0.6)), viewport.height - 255));

  const hud = useGameCodeHud('tur_donusumu');
  const { pushCode, resetCode, advanceQuestion } = hud;

  const stateRef = useRef<BasketMatchState>(newBasketMatch('2p'));
  const rewardedRef = useRef(false);
  const scoredLoggedRef = useRef(false);
  const mutedRef = useRef(false);
  const chargeDirRef = useRef<1 | -1>(1);

  const [muted, setMuted] = useState(false);
  const [aimX, setAimX] = useState(0);
  const [power, setPower] = useState(IDEAL_POWER);
  const [charging, setCharging] = useState(false);
  const [ui, setUi] = useState(() => snapshotUi(newBasketMatch('2p')));

  const analysis = useGameReview(ui.phase === 'question');

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const syncUi = useCallback((next: BasketMatchState) => {
    setUi((prev) => {
      if (
        prev.phase === next.phase &&
        prev.mode === next.mode &&
        prev.round === next.round &&
        prev.overtime === next.overtime &&
        prev.currentPlayer === next.currentPlayer &&
        prev.p0Score === next.players[0].score &&
        prev.p0Made === next.players[0].made &&
        prev.p0Gold === next.players[0].goldenActive &&
        prev.p1Score === next.players[1].score &&
        prev.p1Made === next.players[1].made &&
        prev.p1Gold === next.players[1].goldenActive &&
        prev.spotLabel === next.spot.label &&
        prev.spotPoints === next.spot.points &&
        prev.banner === next.banner
      ) {
        return prev;
      }
      return snapshotUi(next);
    });
  }, []);

  const flushSfxAndCode = useCallback((next: BasketMatchState) => {
    if (next.sfxQueue.length) {
      for (const ev of next.sfxQueue) playBasketSfx(ev, mutedRef.current);
      stateRef.current = { ...next, sfxQueue: [] };
    }
    if (next.ball.scored && !scoredLoggedRef.current) {
      scoredLoggedRef.current = true;
      const pts = next.lastPoints || next.spot.points;
      const pName = next.players[next.currentPlayer].name;
      pushCode(
        hud.difficulty === 'kolay'
          ? `skor = skor + ${pts}`
          : 'skor = skor + int(tabela)',
        hud.difficulty === 'kolay'
          ? `${pName} ${next.ball.swish ? 'SWISH!' : 'BASKET!'}`
          : `tabela = "${pts}" -> ${pName} ${next.ball.swish ? 'SWISH!' : 'BASKET!'}`,
      );
    }
  }, [pushCode, hud.difficulty]);

  const beginMatch = useCallback((mode: BasketMode) => {
    rewardedRef.current = false;
    scoredLoggedRef.current = false;
    analysis.reset();
    setAimX(0);
    setPower(IDEAL_POWER);
    setCharging(false);
    const fresh = startBasketMatch(mode);
    stateRef.current = fresh;
    resetCode(
      mode === '2p' ? 'oyuncu = "Turuncu"' : 'tur = 1',
      mode === '2p' ? '2 Kişilik Düello' : `${hud.meta.label} mod`,
    );
    syncUi(fresh);
  }, [analysis, resetCode, syncUi, hud.meta.label]);

  const fireShot = useCallback((shotAimX: number, shotPower: number) => {
    if (stateRef.current.phase !== 'aim') return;
    scoredLoggedRef.current = false;
    setCharging(false);
    const pct = Math.round(shotPower * 100);
    const deg = Math.round(shotAimX * 15);
    pushCode(
      hud.difficulty === 'kolay'
        ? `sut_at(guc=${pct}, aci=${deg})`
        : `sut_at(guc=int("${pct}"), aci=${deg})`,
      stateRef.current.players[stateRef.current.currentPlayer].name,
    );
    const next = shootBasket(stateRef.current, shotAimX, shotPower);
    stateRef.current = next;
    flushSfxAndCode(next);
    syncUi(next);
  }, [flushSfxAndCode, hud.difficulty, pushCode, syncUi]);

  // Physics loop (runs during flight and turnEnd)
  useEffect(() => {
    if (paused || (ui.phase !== 'flight' && ui.phase !== 'turnEnd')) return;
    let last = performance.now();
    let raf = 0;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = stepBasket3D(stateRef.current, dt);
      stateRef.current = next;
      flushSfxAndCode(next);
      syncUi(next);
      if (next.phase === 'flight' || next.phase === 'turnEnd') {
        raf = requestAnimationFrame(tick);
      }
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, ui.phase, flushSfxAndCode, syncUi]);

  // Hold-to-charge oscillating power meter
  useEffect(() => {
    if (!charging || ui.phase !== 'aim') return;
    const id = setInterval(() => {
      setPower((prev) => {
        let next = prev + chargeDirRef.current * 0.026;
        if (next >= 0.98) {
          next = 0.98;
          chargeDirRef.current = -1;
        } else if (next <= 0.34) {
          next = 0.34;
          chargeDirRef.current = 1;
        }
        return next;
      });
    }, 20);
    return () => clearInterval(id);
  }, [charging, ui.phase]);

  // Keyboard support (Left/Right to aim, Space hold & release to shoot)
  useEffect(() => {
    if (Platform.OS !== 'web' || ui.phase !== 'aim') return;

    function onKeyDown(ev: KeyboardEvent) {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
        ev.preventDefault();
        setAimX((v) => Math.max(-1, Number((v - 0.14).toFixed(2))));
      } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
        ev.preventDefault();
        setAimX((v) => Math.min(1, Number((v + 0.14).toFixed(2))));
      } else if (ev.code === 'Space' && !ev.repeat) {
        ev.preventDefault();
        chargeDirRef.current = 1;
        setPower(0.36);
        setCharging(true);
      }
    }

    function onKeyUp(ev: KeyboardEvent) {
      if (ev.code === 'Space' && charging) {
        ev.preventDefault();
        fireShot(aimX, power);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [ui.phase, charging, aimX, power, fireShot]);

  // Award SQLite points at match end
  useEffect(() => {
    if (ui.phase === 'finished' && !rewardedRef.current) {
      rewardedRef.current = true;
      const totalPts = ui.mode === '2p' ? Math.max(ui.p0Score, ui.p1Score) * 15 : ui.p0Score * 15;
      if (totalPts > 0) {
        void addPoints('basket-atma', Math.min(500, totalPts), '3D Basket Atma');
      }
    }
  }, [ui.phase, ui.mode, ui.p0Score, ui.p1Score, addPoints]);

  const activeName = ui.currentPlayer === 0 ? 'Turuncu' : 'Mavi';
  const powerPct = Math.round(power * 100);
  const inSweetSpot = Math.abs(power - IDEAL_POWER) <= 0.08;

  const winnerHeading = ui.mode === '1p'
    ? `Tur bitti · ${ui.p0Score} Puan!`
    : ui.p0Score === ui.p1Score
      ? 'Berabere!'
      : ui.p0Score > ui.p1Score
        ? 'Turuncu Kazandı!'
        : 'Mavi Kazandı!';

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<>
        <RememberLesson onPress={remember} />
        <FrameIconButton icon={muted ? 'volume-x' : 'volume-2'} label={muted ? 'Sesi aç' : 'Sesi kapat'} onPress={() => setMuted((v) => !v)} />
      </>} />
      {review}
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={[s.shell, { width }]}>
          {/* Header */}
          <View style={s.header}>
            <View style={s.heading}>
              <Copy accessibilityRole="header" style={s.title}>Basket Atma</Copy>
              <Copy style={s.subtitle}>{`${hud.meta.label} · 3B FPS Saha`}</Copy>
            </View>
          </View>

          {/* 1P / 2P Scoreboard */}
          <View style={s.scoreBar}>
            {ui.mode === '2p' ? (
              <>
                <View style={[s.playerCard, { borderColor: ui.currentPlayer === 0 && ui.phase !== 'ready' ? theme.orange : theme.line }]}>
                  <View style={s.playerHead}>
                    <View style={[s.dot, { backgroundColor: theme.orange }]} />
                    <Copy style={s.playerLabel}>Turuncu</Copy>
                    {ui.p0Gold && <Copy style={s.goldMini}>2x</Copy>}
                  </View>
                  <Copy style={[s.playerScore, { color: theme.orange }]}>{ui.p0Score}</Copy>
                </View>

                <View style={s.roundCard}>
                  <Copy style={s.roundText}>
                    {ui.overtime ? 'Uzatma' : `Tur ${Math.min(ui.round, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`}
                  </Copy>
                  <Copy style={s.spotText}>{`${ui.spotLabel} (${ui.spotPoints}p)`}</Copy>
                </View>

                <View style={[s.playerCard, { borderColor: ui.currentPlayer === 1 && ui.phase !== 'ready' ? theme.blue : theme.line }]}>
                  <View style={s.playerHead}>
                    <View style={[s.dot, { backgroundColor: theme.blue }]} />
                    <Copy style={s.playerLabel}>Mavi</Copy>
                    {ui.p1Gold && <Copy style={s.goldMini}>2x</Copy>}
                  </View>
                  <Copy style={[s.playerScore, { color: theme.blue }]}>{ui.p1Score}</Copy>
                </View>
              </>
            ) : (
              <>
                <View style={[s.playerCard, { borderColor: theme.orange }]}>
                  <Copy style={s.playerLabel}>Skor</Copy>
                  <Copy style={[s.playerScore, { color: theme.orange }]}>{ui.p0Score}</Copy>
                </View>

                <View style={s.roundCard}>
                  <Copy style={s.roundText}>{`Tur ${Math.min(ui.round, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`}</Copy>
                  <Copy style={s.spotText}>{`${ui.spotLabel} (${ui.spotPoints}p)`}</Copy>
                </View>

                <View style={s.playerCard}>
                  <Copy style={s.playerLabel}>İsabet</Copy>
                  <Copy style={[s.playerScore, { color: theme.green }]}>{ui.p0Made}</Copy>
                </View>
              </>
            )}
          </View>

          {/* 3D FPS Court Stage + In-Stage Overlays */}
          <View testID="basket-court" style={[s.stageWrap, { width, height }]}>
            <Basket3DCanvas
              stateRef={stateRef}
              aimX={aimX}
              power={power}
              charging={charging}
              width={width}
              height={height}
              onDragAim={(nextAim, nextPow) => {
                setAimX(nextAim);
                setPower(nextPow);
                setCharging(true);
              }}
              onReleaseShot={(shotAim, shotPow) => {
                setAimX(shotAim);
                setPower(shotPow);
                fireShot(shotAim, shotPow);
              }}
              onCancelDrag={() => setCharging(false)}
            />

            {(ui.phase === 'aim' || ui.phase === 'flight' || ui.phase === 'turnEnd') && (
              <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={compact} />
            )}

            {ui.phase === 'question' && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="boost"
                heading={`${activeName} · Altın Top Kodu`}
                rewardText="2x Puan · Altın Top"
                liveContext={`${ui.spotLabel} (+${ui.spotPoints} p) · Skor: ${ui.currentPlayer === 0 ? ui.p0Score : ui.p1Score}`}
                compact={compact}
                record={analysis.record}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed) {
                    pushCode('carpan = 2', `${activeName} 2x Altın Top!`);
                  }
                  const next = resolveBasketCode(stateRef.current, passed);
                  stateRef.current = next;
                  syncUi(next);
                }}
              />
            )}

            {ui.phase === 'ready' && (
              <View style={s.overlay}>
                <View style={s.dialog}>
                  <View style={s.modeBadge}>
                    <Copy style={s.modeBadgeText}>{`${hud.meta.label} · ${hud.meta.short}`}</Copy>
                  </View>
                  <Copy accessibilityRole="header" style={s.dialogTitle}>3B Basket Atma</Copy>
                  <Copy style={s.dialogBody}>
                    Birinci şahıs gözünden fileyi hedefle! Ekranda yukarı sürükleyip bırakabilir veya alttaki Şut At tuşunu basılı tutup bırakabilirsin.
                  </Copy>
                  <View style={s.dialogActions}>
                    <Action
                      accessibilityLabel="2 Kişilik Düello Başlat"
                      onPress={() => beginMatch('2p')}
                      style={s.primaryBtn}
                    >
                      <Feather name="users" size={17} color={theme.accentInk} />
                      <Copy style={s.primaryText}>2 Kişilik Düello</Copy>
                    </Action>
                    <Action
                      accessibilityLabel="1 Kişilik Antrenman Başlat"
                      onPress={() => beginMatch('1p')}
                      style={s.secondaryBtn}
                    >
                      <Feather name="user" size={16} color={theme.ink} />
                      <Copy style={s.secondaryText}>1 Kişilik Antrenman</Copy>
                    </Action>
                  </View>
                </View>
              </View>
            )}

            {ui.phase === 'finished' && (
              <View style={s.overlay}>
                <View style={s.dialog}>
                  <Copy accessibilityRole="header" style={s.dialogTitle}>{winnerHeading}</Copy>
                  <Copy style={s.dialogBody}>
                    {ui.mode === '2p'
                      ? `Turuncu: ${ui.p0Score} p (${ui.p0Made} isabet) · Mavi: ${ui.p1Score} p (${ui.p1Made} isabet)`
                      : `${TOTAL_ROUNDS} turda toplam ${ui.p0Made} isabet ve ${ui.p0Score} puan topladın.`}
                  </Copy>
                  <GameReviewLink answers={analysis.answers} codeLog={hud.liveEntries} />
                  <View style={s.dialogActions}>
                    <Action
                      accessibilityLabel="Rövanş oyna"
                      onPress={() => beginMatch(ui.mode)}
                      style={s.primaryBtn}
                    >
                      <Feather name="rotate-ccw" size={16} color={theme.accentInk} />
                      <Copy style={s.primaryText}>Rövanş</Copy>
                    </Action>
                    <Action
                      accessibilityLabel="Mod değiştir"
                      onPress={() => {
                        const fresh = newBasketMatch(ui.mode === '2p' ? '1p' : '2p');
                        stateRef.current = fresh;
                        syncUi(fresh);
                      }}
                      style={s.secondaryBtn}
                    >
                      <Copy style={s.secondaryText}>Mod Değiştir</Copy>
                    </Action>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Compact Shot Controls + Sweet-Spot Power Meter */}
          <View style={[s.controlsBar, compact && s.controlsBarCompact]}>
            <View style={s.aimGroup}>
              <Action
                accessibilityLabel="Sola nişan al"
                disabled={ui.phase !== 'aim'}
                onPress={() => setAimX((v) => Math.max(-1, Number((v - 0.14).toFixed(2))))}
                style={[s.aimBtn, ui.phase !== 'aim' && s.disabled]}
              >
                <Feather name="chevron-left" size={19} color={theme.ink} />
              </Action>
              <View style={s.meterBox}>
                <View style={s.meterTop}>
                  <Copy style={s.meterLabel}>{`Güç %${powerPct}`}</Copy>
                  <Copy style={[s.meterHint, inSweetSpot && s.meterIdeal]}>
                    {inSweetSpot ? 'Tam Kıvam!' : 'Yeşil Bölge: %72'}
                  </Copy>
                </View>
                <View style={s.meterTrack}>
                  <View style={s.sweetZone} />
                  <View
                    style={[
                      s.meterFill,
                      {
                        width: `${Math.min(100, Math.max(4, powerPct))}%`,
                        backgroundColor: inSweetSpot ? theme.green : theme.accent,
                      },
                    ]}
                  />
                </View>
              </View>
              <Action
                accessibilityLabel="Sağa nişan al"
                disabled={ui.phase !== 'aim'}
                onPress={() => setAimX((v) => Math.min(1, Number((v + 0.14).toFixed(2))))}
                style={[s.aimBtn, ui.phase !== 'aim' && s.disabled]}
              >
                <Feather name="chevron-right" size={19} color={theme.ink} />
              </Action>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Şut At"
              disabled={ui.phase !== 'aim'}
              onPressIn={() => {
                if (ui.phase !== 'aim') return;
                chargeDirRef.current = 1;
                setPower(0.36);
                setCharging(true);
              }}
              onPressOut={() => {
                if (ui.phase !== 'aim' || !charging) return;
                fireShot(aimX, power);
              }}
              style={({ pressed }) => [
                s.shootBtn,
                ui.phase !== 'aim' && s.disabled,
                pressed && s.shootBtnPressed,
              ]}
            >
              <Feather name="arrow-up-circle" size={18} color={theme.accentInk} />
              <Copy style={s.shootBtnText}>
                {charging ? 'Bırak ve At!' : 'Basılı Tut / Şut At'}
              </Copy>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function snapshotUi(state: BasketMatchState) {
  return {
    phase: state.phase,
    mode: state.mode,
    round: state.round,
    overtime: state.overtime,
    currentPlayer: state.currentPlayer,
    p0Score: state.players[0].score,
    p0Made: state.players[0].made,
    p0Gold: state.players[0].goldenActive,
    p1Score: state.players[1].score,
    p1Made: state.players[1].made,
    p1Gold: state.players[1].goldenActive,
    spotLabel: state.spot.label,
    spotPoints: state.spot.points,
    banner: state.banner,
  };
}

const makeStyles = (theme: ThemePalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  scroll: { flexGrow: 1, paddingHorizontal: 10, paddingTop: 16, paddingBottom: 24, alignItems: 'center' },
  shell: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.panel,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { flex: 1, minWidth: 0 },
  title: { color: theme.ink, fontFamily: fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  subtitle: { color: theme.muted, fontSize: 13.5, lineHeight: 18 },
  scoreBar: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  playerCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: theme.panel,
    borderWidth: 1.5,
    borderColor: theme.line,
    borderRadius: 13,
    paddingHorizontal: 11,
    paddingVertical: 7,
    justifyContent: 'center',
    gap: 2,
  },
  playerHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  playerLabel: { color: theme.muted, fontFamily: fonts.bold, fontSize: 12.5 },
  goldMini: {
    backgroundColor: theme.accent,
    color: theme.accentInk,
    fontFamily: fonts.black,
    fontSize: 10,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  playerScore: { fontFamily: fonts.black, fontSize: 22, lineHeight: 26, fontVariant: ['tabular-nums'] },
  roundCard: {
    backgroundColor: theme.panel,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  roundText: { color: theme.ink, fontFamily: fonts.black, fontSize: 13 },
  spotText: { color: theme.ink, fontFamily: fonts.bold, fontSize: 11.5 },
  stageWrap: { position: 'relative', maxWidth: '100%' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(13, 21, 27, 0.76)',
    borderRadius: 16,
    padding: 14,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 15,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: theme.panel,
    borderWidth: 1.5,
    borderColor: theme.line,
    borderRadius: 18,
    padding: 18,
    gap: 11,
    alignItems: 'flex-start',
  },
  modeBadge: {
    backgroundColor: theme.detail,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modeBadgeText: { color: '#1E2A20', fontFamily: fonts.black, fontSize: 12 },
  dialogTitle: { color: theme.ink, fontFamily: fonts.black, fontSize: 22, lineHeight: 26 },
  dialogBody: { color: theme.muted, fontSize: 14.5, lineHeight: 21 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: theme.accent,
    borderBottomWidth: 4,
    borderBottomColor: theme.accentDepth,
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
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  controlsBarCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  aimGroup: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aimBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.panel,
    borderWidth: 1.5,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meterBox: {
    flex: 1,
    backgroundColor: theme.panel,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  meterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  meterLabel: { color: theme.ink, fontFamily: fonts.extraBold, fontSize: 12, fontVariant: ['tabular-nums'] },
  meterHint: { color: theme.muted, fontFamily: fonts.bold, fontSize: 11 },
  meterIdeal: { color: theme.green, fontFamily: fonts.black },
  meterTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#101B26',
    overflow: 'hidden',
    position: 'relative',
  },
  sweetZone: {
    position: 'absolute',
    left: '64%',
    width: '16%',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(124, 245, 164, 0.35)',
  },
  meterFill: { height: '100%', borderRadius: 999 },
  shootBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: theme.accent,
    borderBottomWidth: 4,
    borderBottomColor: theme.accentDepth,
  },
  shootBtnPressed: { opacity: 0.9, transform: [{ translateY: 2 }] },
  shootBtnText: { color: theme.accentInk, fontFamily: fonts.black, fontSize: 14 },
  disabled: { opacity: 0.42 },
});
