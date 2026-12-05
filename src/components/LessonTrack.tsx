import { router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSession } from '../SessionProvider';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import { colors, fonts } from '../theme';
import { Copy } from './ui';
import { GameTile, tileWidth } from './GameTile';

const artwork = {
  fox: require('../../assets/excavation/cover.webp'),
  farm: require('../../assets/farm/cover.webp'),
  launch: require('../../assets/launch/cover.webp'),
  dance: require('../../assets/dance/xbot-cover.webp'),
  pizza: require('../../assets/kitchen/pizza-4.webp'),
  sushi: require('../../assets/kitchen/panda-idle-0.webp'),
};

function playLesson(id: LessonId) {
  if (id === 'ilk-kod') router.push({ pathname: '/hazine-avcisi', params: { lesson: id } });
  else if (id === 'kalkis-kosulu') router.push({ pathname: '/kalkis-izni', params: { lesson: id } });
  else if (id === 'dans-dongusu') router.push({ pathname: '/dans-kombosu', params: { lesson: id } });
  else router.push({ pathname: '/python-dersi/[id]', params: { id } });
}

export function LessonTrack() {
  const { width } = useWindowDimensions();
  const { session } = useSession();
  const done = session.completed_lesson_ids;
  const next = lessonIds.find((id) => !done.includes(id));
  return (
    <View style={styles.track}>
      <View style={styles.head}>
        <Copy accessibilityRole="header" style={styles.title}>Python öğrenme rotası</Copy>
        <Copy accessibilityLabel={done.length + ' ders tamamlandı'} style={styles.counter}>{done.length} / {lessonIds.length}</Copy>
      </View>
      <Copy style={styles.description}>Sırayla ilerle ya da merak ettiğin dersi aç.</Copy>
      <View style={styles.rows}>
        {lessonIds.map((id, index) => {
          const lesson = lessons[id];
          const completed = done.includes(id);
          const topic = id === 'dans-dongusu' ? 'Koreografi' : 'Python · ' + lesson.topic;
          return (
            <GameTile key={id} label={lesson.title + ' dersi' + (completed ? ', tamamlandı' : '') + ', ' + topic}
              title={lesson.title} topic={topic} art={artwork[lesson.world]} tint={colors.tealSoft} contain={lesson.world === 'sushi'}
              onPress={() => playLesson(id)} width={tileWidth(width)} order={index + 1} current={next === id} completed={completed} />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { gap: 6, marginVertical: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  title: { color: colors.ink, fontFamily: fonts.black, fontSize: 25, lineHeight: 30 },
  counter: { color: colors.teal, fontFamily: fonts.extraBold, fontSize: 15, fontVariant: ['tabular-nums'] },
  description: { color: colors.muted, fontSize: 15, marginBottom: 5 },
  rows: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '1.3%', rowGap: 10 },
});
