import { useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  difficultyMeta,
  parseDifficulty,
  pickQuestionByIndex,
  type CodingConcept,
  type GameDifficulty,
  type SkillLevel,
} from '../data/questionBank';
import type { LiveCodeEntry } from './LiveCodeStrip';

export function useGameCodeHud(concept: CodingConcept) {
  const { zorluk } = useLocalSearchParams<{ zorluk?: string }>();
  const [difficulty, setDifficulty] = useState<GameDifficulty>(() => parseDifficulty(zorluk));
  const [questionIndex, setQuestionIndex] = useState(0);
  const nextIdRef = useRef(0);
  const [liveEntries, setLiveEntries] = useState<LiveCodeEntry[]>([]);

  const liveLevel: SkillLevel = difficulty === 'kolay' ? 1 : difficulty === 'orta' ? 2 : 3;

  const selectDifficulty = useCallback((nextDiff: GameDifficulty) => {
    setDifficulty(nextDiff);
    setQuestionIndex(0);
  }, []);

  const pushCode = useCallback((code: string, comment?: string, tag?: string) => {
    const id = ++nextIdRef.current;
    setLiveEntries((prev) => [...prev.slice(-5), { id, code, comment, tag }]);
  }, []);

  const resetCode = useCallback((code?: string, comment?: string) => {
    setQuestionIndex(0);
    if (!code) {
      setLiveEntries([]);
      return;
    }
    const id = ++nextIdRef.current;
    setLiveEntries([{ id, code, comment }]);
  }, []);

  const advanceQuestion = useCallback(() => {
    setQuestionIndex((idx) => idx + 1);
  }, []);

  return {
    difficulty,
    liveLevel,
    meta: difficultyMeta(difficulty),
    liveEntries,
    currentQuestion: pickQuestionByIndex(concept, difficulty, questionIndex),
    selectDifficulty,
    pushCode,
    resetCode,
    advanceQuestion,
  };
}
