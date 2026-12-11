import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ArcadeButton, ArcadeScreen, Sprite, arcadeArt, s, scoreLine } from '../components/Arcade';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { useGameLesson } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Copy } from '../components/ui';
import { arrangeLoot, hookHit, type Loot, type Point } from '../data/arcade';
import { TREASURE_GAME_ID } from '../data/storage';

const accent = '#ffd16c';
const origin = { x: .5, y: .24 };
const targetScore = 80;
const baseTries = 5;
const fox = require('../../assets/excavation/fox-ready.webp');
const earth = require('../../assets/excavation/soil.webp');
const meadow = require('../../assets/excavation/surface.webp');
const gate = require('../../assets/arcade/cave.webp');

type Cast = { end: Point; start: number; item?: Loot; duration: number };

function atDistance(angle: number, distance: number, aspect: number): Point {
  return { x: origin.x + Math.sin(angle) * distance / aspect, y: origin.y + Math.cos(angle) * distance };
}

export default function TreasureGame() {
  const lesson = useGameLesson('ilk-kod', TREASURE_GAME_ID);
  const { completeDemo, completed, isLesson } = lesson;
  const [items, setItems] = useState(arrangeLoot);
  const [layout, setLayout] = useState({ width: 320, height: 300 });
  const [live, setLive] = useState(false);
  const [angle, setAngle] = useState(0);
  const [cast, setCast] = useState<Cast>();
  const [end, setEnd] = useState<Point>();
  const [carrying, setCarrying] = useState<Loot>();
  const [attempts, setAttempts] = useState(0);
  const [score, setScore] = useState(0);
  const [bonus, setBonus] = useState(false);
  const [question, setQuestion] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const hud = useGameCodeHud('degiskenler');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const aspect = layout.width / layout.height;
  const limit = baseTries + Number(bonus);
  const done = live && (attempts >= limit || items.length === 0) && !question;
  const analysis = useGameReview(question);
  const active = live && !done && !cast && !question;

  useEffect(() => {
    if (!active) return;
    const started = Date.now();
    const timer = setInterval(() => setAngle(Math.sin((Date.now() - started) / 620) * 1.23), 25);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (!cast) return;
    const current = cast;
    let raf = 0;
    function frame() {
      const elapsed = (Date.now() - current.start) / 1000;
      const outwardTime = .32;
      const ratio = elapsed < outwardTime ? elapsed / outwardTime : 1 - (elapsed - outwardTime) / current.duration;
      if (ratio > 0 || elapsed === 0) {
        setEnd({ x: origin.x + (current.end.x - origin.x) * ratio, y: origin.y + (current.end.y - origin.y) * ratio });
        if (elapsed >= outwardTime && current.item) setCarrying(current.item);
        raf = requestAnimationFrame(frame);
        return;
      }
      if (current.item) {
        const item = current.item;
        setItems((value) => value.filter(({ id }) => id !== item.id));
        setScore((value) => value + item.value);
        pushCode(
          hud.difficulty === 'kolay' ? `puan = ${score + item.value}` : `ganimet = "${item.kind}"; puan = puan + ${item.value}`,
          `+${item.value} ganimet`,
        );
        setMessage((item.kind === 'chest' ? 'Sandık' : item.kind === 'gold' ? 'Altın' : 'Taş') + ' çıktı. +' + item.value + ' puan!');
      } else {
        pushCode(`if not yakalandi: kanca = ${Math.max(0, limit - attempts - 1)}`, 'Kanca boş döndü');
        setMessage('Kanca boş döndü. Bir sonraki atışı dene.');
      }
      setCast(undefined);
      setEnd(undefined);
      setCarrying(undefined);
      setAttempts(attempts + 1);
      if (attempts + 1 === baseTries && !answered) setQuestion(true);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [cast, attempts, answered, score, limit, pushCode, hud.difficulty]);

  useEffect(() => {
    if (!done || completed || (isLesson ? !bonus : score < targetScore)) return;
    void completeDemo(TREASURE_GAME_ID).catch(() => setSaveFailed(true));
  }, [done, completed, isLesson, bonus, score, completeDemo]);

  function launch() {
    if (!active) return;
    const sin = Math.sin(angle);
    const max = Math.min(.73 / Math.cos(angle), .49 * aspect / Math.max(Math.abs(sin), .001));
    const far = atDistance(angle, max, aspect);
    const item = hookHit(items, origin, far, aspect);
    pushCode('kanca_at()', 'Altın ve sandık aranıyor');
    setCast({ end: item ?? far, item, start: Date.now(), duration: item ? .34 + item.size * 6 : .29 });
  }

  function reset() {
    analysis.reset();
    resetCode('puan = 0', 'Kazı başladı');
    setItems(arrangeLoot());
    setAttempts(0);
    setScore(0);
    setQuestionIndex((value) => live ? value + 1 : value);
    setBonus(false);
    setAnswered(false);
    setMessage('');
    setSaveFailed(false);
    setAngle(0);
    setLive(true);
  }

  const tip = end ?? atDistance(angle, .12, aspect);
  const dx = (tip.x - origin.x) * layout.width;
  const dy = (tip.y - origin.y) * layout.height;

  if (lesson.intro) return lesson.intro;
  return <ArcadeScreen title="Hazine Avcısı"
    instruction={`${hud.meta.label} · Kanca sallanırken doğru anı yakala.`} accent={accent}>
    <View style={s.bar}>
      {scoreLine('Ganimet', score + ' / ' + targetScore, accent)}
      {scoreLine('Kalan kanca', Math.max(0, limit - attempts), '#ecf7ee')}
    </View>
    <View style={[s.stage, styles.mine]} onLayout={({ nativeEvent }) => setLayout(nativeEvent.layout)}>
      <Image source={earth} contentFit="fill" style={styles.earth} accessible={false} />
      <Image source={meadow} contentFit="cover" style={styles.surface} accessible={false} />
      <View style={styles.ledge} />
      <Sprite source={gate} size={91} at={{ x: .83, y: .139 }} />
      <Sprite source={fox} size={105} at={{ x: .43, y: .136 }} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {items.map((item) => carrying?.id !== item.id &&
          <Sprite key={item.id} source={arcadeArt[item.kind]} at={item} size={layout.width * item.size * 1.6} />)}
        <View style={[styles.rope, { height: Math.hypot(dx, dy), left: origin.x * layout.width - 1,
          top: origin.y * layout.height, transform: [{ rotate: Math.atan2(-dx, dy) + 'rad' }], transformOrigin: 'top center' }]} />
        {carrying && <Sprite source={arcadeArt[carrying.kind]} at={tip} size={layout.width * carrying.size * 1.55} />}
        <View style={[styles.claw, { left: tip.x * layout.width - 12, top: tip.y * layout.height - 10 }]}>
          <Feather name="anchor" color={accent} size={25} />
        </View>
        <View style={styles.winch}><Feather name="settings" color="#ffdb96" size={17} /></View>
      </View>
      {!question && !done && <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} />}
      {question && (
        <InStageChallengeOverlay
          question={hud.currentQuestion}
          mode="boost"
          heading="Ekstra Kanca Kodu"
          rewardText="+1 Kanca Hakkı"
          compact={layout.width < 460}
          record={analysis.record}
          onResolve={(correct) => {
            advanceQuestion();
            setQuestion(false);
            setAnswered(true);
            setBonus(correct);
            if (correct) {
              setMessage('Bir kanca hakkı daha kazandın!');
              pushCode('hak = hak + 1', '+1 ekstra kanca!');
            }
          }}
        />
      )}
    </View>
    <Copy accessibilityLiveRegion="polite" style={s.text}>
      {done ? score >= targetScore ? 'Hazineyi buldun! ' + score + ' puan topladın.' : 'Tur bitti. ' + score + ' puan topladın.'
        : message || 'Büyük ganimet daha yavaş çekilir, daha çok puan getirir.'}
    </Copy>
    {saveFailed && <Copy accessibilityRole="alert" style={s.text}>İlerleme kaydedilemedi. Bir tur daha oynayarak tekrar deneyebilirsin.</Copy>}
    {done && <GameReviewLink answers={analysis.answers} />}
    {!question && <View style={s.row}>
      <ArcadeButton label={done ? 'Yeni kazı' : live ? 'Kancayı fırlat' : 'Kazıya başla'}
        accent={accent} onPress={live && !done ? launch : reset} disabled={!!cast} />
    </View>}
  </ArcadeScreen>;
}

const styles = StyleSheet.create({
  mine: { aspectRatio: 1.8, minHeight: 280, maxHeight: 440, backgroundColor: '#744739' },
  earth: { position: 'absolute', top: '24%', bottom: 0, left: 0, right: 0 },
  surface: { position: 'absolute', top: 0, left: 0, right: 0, height: '24%', backgroundColor: '#334f50' },
  ledge: { position: 'absolute', top: '23.5%', left: 0, right: 0, height: '1.5%', backgroundColor: '#c69765' },
  winch: { position: 'absolute', left: '50%', top: '24%', transform: [{ translateX: -11 }, { translateY: -12 }],
    padding: 3, backgroundColor: '#303a40', borderRadius: 14 },
  rope: { position: 'absolute', width: 2, backgroundColor: '#ffc67d' },
  claw: { position: 'absolute' },
});
