import { GameReviewLink, useGameReview } from '../components/GameReview';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { ArcadeButton, ArcadeScreen, CodeBreak, Sprite, arcadeArt, s, scoreLine } from '../components/Arcade';
import { Copy } from '../components/ui';
import { basketPosition, basketQuestion, basketRim, basketStart, gravity, type Point } from '../data/arcade';

const accent = '#ffba75';

function swipeVelocity(dx: number, dy: number): Point {
  return { x: Math.max(-.2, Math.min(.92, .40 + dx / 220)), y: -Math.max(.8, Math.min(2.5, -dy / 62)) };
}

export default function BasketGame() {
  const [size, setSize] = useState({ width: 320, height: 280 });
  const [ball, setBall] = useState(basketStart);
  const [shot, setShot] = useState<Point & { started: number }>();
  const [aim, setAim] = useState<Point>();
  const [attempts, setAttempts] = useState(0);
  const [score, setScore] = useState(0);
  const [bonus, setBonus] = useState(false);
  const [asked, setAsked] = useState(false);
  const [question, setQuestion] = useState(false);
  const [message, setMessage] = useState('');
  const limit = bonus ? 6 : 5;
  const done = attempts >= limit;
  const analysis = useGameReview(question);
  const ready = !shot && !question && !done;
  const launch = useCallback((velocity: Point) => {
    if (!ready) return;
    setMessage('');
    const started = Date.now();
    setShot((current) => current ?? { ...velocity, started });
  }, [ready]);

  const gesture = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => ready,
    onPanResponderMove: (_, state) => { setAim(swipeVelocity(state.dx, state.dy)); },
    onPanResponderRelease: (_, state) => {
      setAim(undefined);
      if (state.dy < -20) launch(swipeVelocity(state.dx, state.dy));
    },
    onPanResponderTerminate: () => setAim(undefined),
    onPanResponderTerminationRequest: () => false,
  }), [ready, launch]);

  useEffect(() => {
    if (!shot) return;
    const discriminant = shot.y ** 2 - 2 * gravity * (basketStart.y - basketRim.y);
    const rimTime = discriminant > 0 ? (-shot.y + Math.sqrt(discriminant)) / gravity : Infinity;
    const rimX = basketPosition(shot, rimTime).x;
    const scored = Math.abs(rimX - basketRim.x) < .062;
    let raf = 0;
    function frame() {
      const time = (Date.now() - shot!.started) / 1000;
      const next = basketPosition(shot!, time);
      if (next.y < 1.08 && next.x > -.12 && next.x < 1.1 && (!scored || time < rimTime + .13)) {
        setBall(next);
        raf = requestAnimationFrame(frame);
        return;
      }
      setBall(basketStart);
      setShot(undefined);
      setAttempts(attempts + 1);
      if (scored) setScore((value) => value + 1);
      setMessage(scored ? 'Basket!' : 'Top potaya girmedi. Bir sonraki atış senin.');
      if (!asked && attempts === 2) { setAsked(true); setQuestion(true); }
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [shot, attempts, asked]);

  const dots = aim ? [0.14, .26, .38, .50, .62].map((time) => basketPosition(aim, time)) : [];
  const [power, setPower] = useState(2);
  const powers = [1.46, 1.62, 1.78, 1.94, 2.10];
  const [direction, setDirection] = useState(2);
  const angles = [.30, .36, .407, .47, .54];

  return <ArcadeScreen title="Basket Atma" instruction="Topu yukarı sürükleyip bırak. Parmağının yönü ve ne kadar çektiğin atışı değiştirir."
    accent={accent} scrollEnabled={!aim}>
    <View style={s.bar}>
      {scoreLine('Basket', score, accent)}{scoreLine('Atış', attempts + ' / ' + limit, '#eff8f9')}
    </View>
    <View testID="basket-court" style={[s.stage, styles.court]} onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)} {...gesture.panHandlers}>
      <View style={styles.walls} pointerEvents="none" />
      <View style={styles.floor} pointerEvents="none" />
      <View style={styles.key} pointerEvents="none" />
      <View style={styles.line} pointerEvents="none" />
      <View style={styles.pole} pointerEvents="none" />
      <View style={styles.backboard} pointerEvents="none"><View style={styles.square} /></View>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Sprite source={arcadeArt.hoop} size={size.width * .34}
          at={{ x: basketRim.x, y: basketRim.y + (size.width * .34 * .13) / size.height }} />
        {dots.map((dot, i) => <View key={i} style={[styles.dot, { left: (dot.x * 100) + '%', top: (dot.y * 100) + '%' }]} />)}
        <Sprite source={arcadeArt.basketball} size={Math.max(27, size.width * .07)} at={ball} />
      </View>
    </View>
    {!!message && <Copy accessibilityLiveRegion="polite" style={s.text}>{done ? 'Tur bitti. ' + score + ' basket attın.' : message}</Copy>}
    {done && !question && <GameReviewLink answers={analysis.answers} />}
    {question ? <CodeBreak question={basketQuestion} accent={accent} record={analysis.record}
      finish={(correct) => { setBonus(correct); setQuestion(false); if (correct) setMessage('Bir atış daha kazandın!'); }} />
      : done ? <View style={s.row}><ArcadeButton accent={accent} label="Yeni tur" onPress={() => {
        analysis.reset(); setAttempts(0); setScore(0); setBonus(false); setAsked(false); setMessage(''); setPower(2); setDirection(2);
      }} /></View> : <View style={s.row}>
        <ArcadeButton accent={accent} label={'Yön ' + (direction + 1) + '/5'} disabled={!ready} secondary onPress={() => setDirection((value) => (value + 1) % 5)} />
        <ArcadeButton accent={accent} label={'Güç ' + (power + 1) + '/5'} disabled={!ready} secondary onPress={() => setPower((value) => (value + 1) % 5)} />
        <ArcadeButton accent={accent} label="Topu at" disabled={!ready}
          onPress={() => launch({ x: angles[direction], y: -powers[power] })} />
      </View>}
  </ArcadeScreen>;
}

const styles = StyleSheet.create({
  court: { aspectRatio: 1.65, minHeight: 238, maxHeight: 430, backgroundColor: '#294b63', ...{ touchAction: 'none' } },
  walls: { position: 'absolute', top: '17%', left: 0, right: 0, bottom: '38%', borderTopWidth: 2,
    borderBottomWidth: 4, borderColor: '#6a91a1', backgroundColor: '#345a72' },
  key: { position: 'absolute', left: '58%', bottom: '-5%', width: '34%', height: '25%',
    backgroundColor: '#b86a48', borderColor: '#ffc092', borderWidth: 2, borderTopLeftRadius: 48, borderTopRightRadius: 48 },
  floor: { position: 'absolute', bottom: 0, left: 0, width: '100%', height: '22%', backgroundColor: '#945436', borderTopWidth: 3, borderTopColor: '#e9a071' },
  line: { position: 'absolute', bottom: '8%', left: '12%', width: '76%', height: '6%', borderBottomWidth: 2, borderColor: '#ffc092' },
  pole: { position: 'absolute', left: '80%', top: '29%', width: '2%', height: '54%', transform: [{ skewX: '-7deg' }], backgroundColor: '#153145' },
  backboard: { position: 'absolute', left: '61%', top: '18%', width: '23%', height: '22%',
    borderWidth: 3, borderColor: '#bad4dc', backgroundColor: '#456c81', borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  square: { width: '38%', height: '45%', borderWidth: 2, borderColor: '#dae8e7' },
  dot: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#ffe2be' },
});
