import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { ArcadeButton, ArcadeScreen, Sprite, arcadeArt, useArcadeStyles, scoreLine } from '../components/Arcade';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Copy } from '../components/ui';
import { dartScore, type Point } from '../data/arcade';

const accent = '#ffc779';
const players = ['Turuncu', 'Mavi'];
const playerColors = ['#ffb65d', '#8bddff'];
type Hit = Point & { player: number; score: number };

function aim(elapsed: number, round: number) {
  const speed = 1 + (round - 1) * .15;
  return { x: .5 + .43 * Math.sin(elapsed * speed * 2.36), y: .5 + .43 * Math.sin(elapsed * speed * 3.4 + 1.2) };
}

export default function DartGame() {
  const s = useArcadeStyles();
  const { width } = useWindowDimensions();
  const board = Math.min(410, width - 52);
  const [started, setStarted] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [bonuses, setBonuses] = useState([0, 0]);
  const [questionPlayer, setQuestionPlayer] = useState<number>();
  const [target, setTarget] = useState<Point>({ x: .5, y: .5 });
  const clock = useRef(0);
  const hud = useGameCodeHud('degiskenler');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const player = hits.length % 2;
  const round = Math.min(3, Math.floor(hits.length / 2) + 1);
  const done = hits.length === 6;
  const analysis = useGameReview(questionPlayer !== undefined, questionPlayer);
  const active = started && !done && questionPlayer === undefined;

  useEffect(() => {
    if (!active) return;
    clock.current = Date.now();
    const timer = setInterval(() => setTarget(aim((Date.now() - clock.current) / 1000, round)), 33);
    return () => clearInterval(timer);
  }, [active, hits.length, round]);

  function throwDart() {
    if (!active) return;
    const score = dartScore((target.x - .5) * 2, (target.y - .5) * 2);
    setHits([...hits, { ...target, player, score }]);
    pushCode(
      hud.difficulty === 'kolay' ? `puan = ${score}` : `skor = skor + ${score}`,
      `${players[player]} isabet!`,
    );
    if (round === 2) setQuestionPlayer(player);
  }

  function restart() {
    analysis.reset();
    resetCode('tur = 1', 'Düello başladı');
    setHits([]);
    setBonuses([0, 0]);
    setTarget({ x: .5, y: .5 });
    setStarted(true);
  }

  const totals = players.map((_, index) => hits.reduce((sum, hit) => sum + (hit.player === index ? hit.score : 0), bonuses[index]));
  const last = hits.at(-1);
  const result = totals[0] === totals[1] ? 'Berabere!' : players[totals[0] > totals[1] ? 0 : 1] + ' kazandı!';
  return <ArcadeScreen title="İki Kişilik Dart" instruction={`${hud.meta.label} · Nişan doğru yere gelince at.`} accent={accent}>
    <View style={s.bar}>
      {scoreLine(players[0], totals[0], playerColors[0])}
      {scoreLine('Tur', round + ' / 3')}
      {scoreLine(players[1], totals[1], playerColors[1])}
    </View>
    <View style={[s.stage, styles.stage]}>
      <View style={{ width: board, height: board }}>
        <Sprite source={arcadeArt.dartboard} size={board} at={{ x: .5, y: .5 }} />
        {hits.map((hit, i) => <View key={i} pointerEvents="none" style={[styles.mark, {
          left: hit.x * board - 6, top: hit.y * board - 6, backgroundColor: playerColors[hit.player],
        }]}>
          <View style={[styles.shaft, { backgroundColor: playerColors[hit.player] }]} />
          <View style={[styles.flight, { backgroundColor: playerColors[hit.player] }]} />
        </View>)}
        {active && <View pointerEvents="none" style={{ position: 'absolute', left: target.x * board - 13, top: target.y * board - 13 }}>
          <Feather name="crosshair" size={26} color={playerColors[player]} />
        </View>}
      </View>
      {started && !done && questionPlayer === undefined && (
        <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={width < 500} />
      )}
      {questionPlayer !== undefined && (
        <InStageChallengeOverlay
          question={hud.currentQuestion}
          mode="boost"
          heading={`${players[questionPlayer]} Bonus Kodu`}
          rewardText="+10 Bonus Puan"
          compact={width < 500}
          record={(answer) => analysis.record({ ...answer, label: players[questionPlayer] + ' · ' + answer.label })}
          onResolve={(correct) => {
            advanceQuestion();
            if (correct) {
              setBonuses((scores) => scores.map((sc, index) => sc + (index === questionPlayer ? 10 : 0)));
              pushCode('bonus = bonus + 10', `${players[questionPlayer]} +10!`);
            }
            setQuestionPlayer(undefined);
          }}
        />
      )}
    </View>
    <Copy accessibilityLiveRegion="polite" style={s.text}>
      {done ? result : last ? players[last.player] + ' ' + last.score + ' puan aldı.' : 'Arkadaşınla sırayla at.'}
    </Copy>
    {done && questionPlayer === undefined && <GameReviewLink answers={analysis.answers} detail={result} />}
    {questionPlayer === undefined && <View style={s.row}>
      <ArcadeButton label={done ? 'Rövanş' : started ? players[player] + ' atsın' : 'Düelloyu başlat'}
        accent={active ? playerColors[player] : accent} onPress={active ? throwDart : restart} />
    </View>}
  </ArcadeScreen>;
}

const styles = StyleSheet.create({
  stage: { backgroundColor: '#412d32', alignItems: 'center', paddingVertical: 13 },
  mark: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#142631' },
  shaft: { position: 'absolute', left: 2, bottom: 5, width: 3, height: 18, borderRadius: 2, transform: [{ rotate: '32deg' }] },
  flight: { position: 'absolute', left: 7, bottom: 17, width: 8, height: 8, borderRadius: 2, transform: [{ rotate: '32deg' }] },
});
