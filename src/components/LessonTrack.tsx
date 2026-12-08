import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSession } from '../SessionProvider';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import { colors, fonts } from '../theme';
import { type TileColors } from './GameTile';
import { Action, Copy } from './ui';

const artwork = {
  fox: require('../../assets/excavation/cover.webp'),
  farm: require('../../assets/farm/cover.webp'),
  launch: require('../../assets/launch/cover.webp'),
  dance: require('../../assets/dance/xbot-cover.webp'),
  pizza: require('../../assets/kitchen/pizza-4.webp'),
  sushi: require('../../assets/kitchen/panda-idle-0.webp'),
};

const defaultTile: TileColors = {
  paper: '#F8FEFC',
  line: '#C6DDDA',
  ink: '#142842',
  muted: '#435E70',
  forest: '#246F6B',
  focus: colors.focus,
};

function playLesson(id: LessonId) {
  if (id === 'ilk-kod') router.push({ pathname: '/hazine-avcisi', params: { lesson: id } });
  else if (id === 'kalkis-kosulu') router.push({ pathname: '/kalkis-izni', params: { lesson: id } });
  else if (id === 'dans-dongusu') router.push({ pathname: '/dans-kombosu', params: { lesson: id } });
  else router.push({ pathname: '/python-dersi/[id]', params: { id } });
}

export function LessonTrack({ palette = defaultTile, ink = colors.ink, muted = colors.muted, accent = colors.teal, surface }: {
  palette?: TileColors; ink?: string; muted?: string; accent?: string; surface?: string;
}) {
  const { session } = useSession();
  const done = session.completed_lesson_ids;
  const next = lessonIds.find((id) => !done.includes(id));
  const cardBg = surface ?? palette.paper;
  const accentInk = palette.onAccent ?? '#FFFFFF';

  return (
    <View style={styles.track}>
      <View style={styles.head}>
        <Copy accessibilityRole="header" style={[styles.title, { color: ink }]}>Python öğrenme rotası</Copy>
        <Copy accessibilityLabel={done.length + ' ders tamamlandı'} style={[styles.counter, { color: accent }]}>{done.length} / {lessonIds.length}</Copy>
      </View>
      <Copy style={[styles.description, { color: muted }]}>Sırayla ilerle ya da merak ettiğin dersi aç.</Copy>
      <View style={styles.roadmap}>
        {lessonIds.map((id, index) => {
          const lesson = lessons[id];
          const completed = done.includes(id);
          const current = next === id;
          const isLast = index === lessonIds.length - 1;
          const topic = id === 'dans-dongusu' ? 'Koreografi' : 'Python · ' + lesson.topic;
          const cleanTopic = topic.startsWith('Python · ') ? topic.slice(9) : topic;
          const nodeActive = completed || current;

          return (
            <View key={id} style={styles.stopRow}>
              <View style={styles.rail} accessible={false}>
                <View style={[
                  styles.node,
                  {
                    backgroundColor: nodeActive ? accent : cardBg,
                    borderColor: nodeActive ? accent : palette.line,
                  },
                ]}>
                  {completed ? (
                    <Feather name="check" size={16} color={accentInk} />
                  ) : (
                    <Copy style={[styles.nodeNum, { color: nodeActive ? accentInk : palette.ink }]}>{index + 1}</Copy>
                  )}
                </View>
                {!isLast && (
                  <View style={[
                    styles.connector,
                    { backgroundColor: completed ? accent : palette.line },
                  ]} />
                )}
              </View>

              <Action
                accessibilityLabel={lesson.title + ' dersi' + (completed ? ', tamamlandı' : '') + ', ' + topic}
                onPress={() => playLesson(id)}
                focusColor={palette.focus}
                pressedStyle={styles.cardPressed}
                style={[
                  styles.card,
                  {
                    backgroundColor: cardBg,
                    borderColor: current ? accent : palette.line,
                    borderBottomColor: current ? accent : (palette.depth ?? palette.line),
                  },
                  current && styles.cardCurrent,
                ]}
              >
                <View style={[styles.thumb, { backgroundColor: colors.tealSoft }]}>
                  <Image
                    source={artwork[lesson.world]}
                    accessible={false}
                    contentFit={lesson.world === 'sushi' ? 'contain' : 'cover'}
                    style={lesson.world === 'sushi' ? styles.thumbContain : StyleSheet.absoluteFill}
                  />
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <Copy style={[styles.cardTitle, { color: palette.ink }]}>{lesson.title}</Copy>
                    {(completed || current) && (
                      <View style={[styles.statusPill, { backgroundColor: accent }]}>
                        <Copy style={[styles.statusText, { color: accentInk }]}>
                          {completed ? 'Tamamlandı' : 'Sıradaki'}
                        </Copy>
                      </View>
                    )}
                  </View>
                  <Copy style={[styles.cardTopic, { color: palette.muted }]}>{cleanTopic}</Copy>
                </View>

                <Feather name="chevron-right" size={18} color={current ? accent : palette.muted} />
              </Action>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { gap: 8, marginVertical: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  title: { fontFamily: fonts.black, fontSize: 25, lineHeight: 30 },
  counter: { fontFamily: fonts.extraBold, fontSize: 15, fontVariant: ['tabular-nums'] },
  description: { fontSize: 15, marginBottom: 8 },
  roadmap: { gap: 0 },
  stopRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  rail: { width: 34, alignItems: 'center' },
  node: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  nodeNum: { fontFamily: fonts.black, fontSize: 14, fontVariant: ['tabular-nums'] },
  connector: { width: 3, flex: 1, minHeight: 16, marginVertical: 4, borderRadius: 2 },
  card: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  cardCurrent: { borderWidth: 2, borderBottomWidth: 4 },
  cardPressed: { borderBottomWidth: 2, transform: [{ translateY: 2 }], opacity: 0.96 },
  thumb: {
    width: 84,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    flexShrink: 0,
  },
  thumbContain: { position: 'absolute', width: '82%', height: '82%', top: '9%', left: '9%' },
  cardBody: { flex: 1, minWidth: 0, gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  cardTitle: { fontFamily: fonts.black, fontSize: 16, lineHeight: 20 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  statusText: { fontFamily: fonts.black, fontSize: 11, lineHeight: 14 },
  cardTopic: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
});
