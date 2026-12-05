import type { RecordAnswer } from './GameReview';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { ArcadeButton, s } from './Arcade';
import { Copy } from './ui';

export function LifeQuestion({ code, prompt, answer, hints, feedback, resolve, record }: {
  code: string; prompt: string; answer: string; hints: readonly [string, string]; feedback: string;
  resolve: (answer?: string) => void; record: RecordAnswer;
}) {
  const [draft, setDraft] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [help, setHelp] = useState(0);
  const exhausted = attempts === 2;
  function submit() {
    if (!draft.trim() || exhausted) return;
    const choice = draft.trim();
    record({ label: 'Bir can daha', correct: choice === answer, caption: prompt + ' ' + feedback,
      code: code.replace('___', () => answer), attempt: code.replace('___', () => choice) });
    if (choice === answer) resolve(draft);
    else setAttempts((count) => Math.min(count + 1, 2));
  }
  return <View style={s.question}>
    <Copy accessibilityRole="header" style={s.questionTitle}>Bir can daha</Copy>
    <Copy style={s.text}>{prompt}</Copy>
    <Copy style={s.code}>{code}</Copy>
    <TextInput accessibilityLabel="Python cevabı" value={draft} onChangeText={setDraft} onSubmitEditing={submit}
      autoCapitalize="none" autoCorrect={false} spellCheck={false} maxLength={32} editable={!exhausted}
      placeholder="Boşluğu doldur" placeholderTextColor="#adc0cb" returnKeyType="done" style={styles.input} />
    {attempts > 0 && <Copy accessibilityRole="alert" style={s.text}>
      {exhausted ? 'Doğru cevap ' + answer + '. ' + feedback : feedback + ' Bir kez daha dene.'}
    </Copy>}
    {hints.slice(0, help).map((hint) => <Copy style={s.text} key={hint}>{hint}</Copy>)}
    <View style={s.row}>
      {!exhausted && <ArcadeButton label="Cevabı gönder" accent="#cbef96" disabled={!draft.trim()} onPress={submit} />}
      {help < hints.length && <ArcadeButton label={help ? 'Örnek göster' : 'İpucu'} accent="#cbef96" secondary onPress={() => setHelp(help + 1)} />}
      <ArcadeButton label="Turu bitir" accent="#cbef96" secondary onPress={() => resolve(exhausted ? draft : undefined)} />
    </View>
  </View>;
}
const styles = StyleSheet.create({
  input: { color: '#f4fcfa', backgroundColor: '#101d28', borderWidth: 1, borderColor: '#78959f',
    borderRadius: 8, minHeight: 48, paddingHorizontal: 12, fontSize: 16,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }) },
});
