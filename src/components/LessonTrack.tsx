import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSession } from '../SessionProvider';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import { colors, fonts } from '../theme';
import { Action, Copy } from './ui';

const artwork = {
  fox: require('../../assets/excavation/cover.webp'),
  farm: require('../../assets/farm/cover.webp'),
  launch: require('../../assets/launch/cover.webp'),
  dance: require('../../assets/dance/cover.webp'),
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
          return (
            <Action key={id} accessibilityLabel={lesson.title + ' dersi' + (completed ? ', tamamlandı' : '')}
              onPress={() => playLesson(id)} style={[styles.row, next === id && styles.next]}>
              <Copy style={styles.number}>{String(index + 1).padStart(2, '0')}</Copy>
              <Image source={artwork[lesson.world]} contentFit={lesson.world === 'sushi' ? 'contain' : 'cover'} style={styles.image} accessible={false} />
              <View style={styles.text}>
                <Copy style={styles.label}>{lesson.title}</Copy>
                <Copy style={styles.topic}>{lesson.topic}</Copy>
              </View>
              <Feather name={completed ? 'check-circle' : 'arrow-right'} size={20} color={colors.teal} />
            </Action>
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
  rows: { borderTopWidth: 1, borderColor: colors.teal },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', minHeight: 64, gap: 10,
    paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: colors.line },
  next: { backgroundColor: colors.mint },
  number: { color: colors.teal, fontFamily: fonts.black, fontSize: 13, fontVariant: ['tabular-nums'] },
  image: { width: 56, height: 46, borderRadius: 6, backgroundColor: colors.tealSoft },
  text: { flex: 1, minWidth: 0 },
  label: { color: colors.ink, fontFamily: fonts.black, fontSize: 16, lineHeight: 21 },
  topic: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
