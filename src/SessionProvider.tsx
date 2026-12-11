import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';
import { LoadingScreen, PrimaryButton, ErrorMessage } from './components/ui';
import {
  ALL_CODING_CONCEPTS,
  awardPoints as dbAwardPoints,
  createClass as dbCreateClass,
  enterGuest as dbEnterGuest,
  joinClass as dbJoinClass,
  leaveClass as dbLeaveClass,
  loginMember as dbLoginMember,
  logoutSession as dbLogoutSession,
  markDemoCompleted as dbMarkDemoCompleted,
  markLessonProgress,
  readAllConceptMastery as dbReadAllConceptMastery,
  readClassLeaderboard,
  readConceptMastery as dbReadConceptMastery,
  readSession,
  recordConceptAttempt as dbRecordConceptAttempt,
  registerMember as dbRegisterMember,
  saveLastGame,
  saveWelcome,
  type ClassInfo,
  type ClassLeaderboard,
  type ConceptAttemptResult,
  type ConceptMastery,
  type Session,
} from './data/storage';
import type { CodingConcept, SkillLevel } from './data/questionBank';
import { colors } from './theme';
import type { LessonId, LessonProgress } from './data/lessonIds';

type SessionContextValue = {
  session: Session;
  setWelcomeSeen: (seen: boolean) => Promise<void>;
  recordVisit: (id: string) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  completeDemo: (gameId: string) => Promise<void>;
  recordLesson: (lesson: LessonId, state: LessonProgress) => Promise<void>;
  joinClass: (codeOrQr: string) => Promise<ClassInfo>;
  createClass: (name: string) => Promise<ClassInfo>;
  leaveClass: () => Promise<void>;
  addPoints: (gameId: string, points: number, reason?: string) => Promise<void>;
  getLeaderboard: () => Promise<ClassLeaderboard | null>;
  getAllConceptMastery: () => Promise<ConceptMastery[]>;
  getConceptMastery: (concept: CodingConcept) => Promise<ConceptMastery>;
  recordConceptResult: (concept: CodingConcept, correct: boolean, pointsIfCorrect: number, reason?: string) => Promise<ConceptAttemptResult>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children, database }: { children: ReactNode; database: SQLiteDatabase }) {
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(async () => {
    const saved = await readSession(database);
    setSession(saved);
  }, [database]);

  useEffect(() => {
    let active = true;
    readSession(database).then(
      (saved) => { if (active) setSession(saved); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [database, attempt]);

  const setWelcomeSeen = useCallback(async (seen: boolean) => {
    await saveWelcome(database, seen);
    setSession((current) => current && { ...current, welcome_seen: seen ? 1 : 0 });
  }, [database]);

  const recordVisit = useCallback(async (id: string) => {
    await saveLastGame(database, id);
    setSession((current) => current && { ...current, last_game_id: id });
  }, [database]);

  const continueAsGuest = useCallback(async () => {
    await dbEnterGuest(database);
    await reload();
  }, [database, reload]);

  const register = useCallback(async (username: string, password: string) => {
    await dbRegisterMember(database, username, password);
    await reload();
  }, [database, reload]);

  const login = useCallback(async (username: string, password: string) => {
    await dbLoginMember(database, username, password);
    await reload();
  }, [database, reload]);

  const logout = useCallback(async () => {
    await dbLogoutSession(database);
    await reload();
  }, [database, reload]);

  const completeDemo = useCallback(async (gameId: string) => {
    await dbMarkDemoCompleted(database, gameId);
    await reload();
  }, [database, reload]);

  const recordLesson = useCallback(async (lesson: LessonId, state: LessonProgress) => {
    await markLessonProgress(database, lesson, state);
    await reload();
  }, [database, reload]);

  const joinClass = useCallback(async (codeOrQr: string) => {
    const info = await dbJoinClass(database, codeOrQr);
    await reload();
    return info;
  }, [database, reload]);

  const createClass = useCallback(async (name: string) => {
    const info = await dbCreateClass(database, name);
    await reload();
    return info;
  }, [database, reload]);

  const leaveClass = useCallback(async () => {
    await dbLeaveClass(database);
    await reload();
  }, [database, reload]);

  const addPoints = useCallback(async (gameId: string, points: number, reason?: string) => {
    const nextPoints = await dbAwardPoints(database, gameId, points, reason);
    setSession((current) => current && { ...current, user_points: nextPoints });
  }, [database]);

  const getLeaderboard = useCallback(async () => {
    return readClassLeaderboard(database);
  }, [database]);

  const getConceptMastery = useCallback(async (concept: CodingConcept) => {
    return dbReadConceptMastery(database, concept);
  }, [database]);

  const getAllConceptMastery = useCallback(async () => {
    return dbReadAllConceptMastery(database);
  }, [database]);

  const recordConceptResult = useCallback(async (
    concept: CodingConcept,
    correct: boolean,
    pointsIfCorrect: number,
    reason?: string,
  ) => {
    const res = await dbRecordConceptAttempt(database, concept, correct, pointsIfCorrect, reason);
    if (res.awardedPoints > 0) {
      setSession((current) => current && { ...current, user_points: res.totalPoints });
    }
    return res;
  }, [database]);

  if (failed) {
    return (
      <View style={styles.error}>
        <ErrorMessage message="Cihazındaki kayıt açılamadı. Bir kez daha deneyelim." />
        <PrimaryButton label="Tekrar dene" onPress={() => { setFailed(false); setAttempt((value) => value + 1); }} />
      </View>
    );
  }
  if (!session) return <LoadingScreen />;

  return (
    <SessionContext.Provider
      value={{
        session,
        setWelcomeSeen,
        recordVisit,
        continueAsGuest,
        register,
        login,
        logout,
        completeDemo,
        recordLesson,
        joinClass,
        createClass,
        leaveClass,
        addPoints,
        getLeaderboard,
        getAllConceptMastery,
        getConceptMastery,
        recordConceptResult,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function TemporaryGuestSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({
    welcome_seen: 0,
    last_game_id: null,
    auth_mode: 'guest',
    active_user_id: null,
    user_name: null,
    user_email: null,
    user_points: 0,
    class_code: null,
    class_name: null,
    completed_game_ids: [],
    seen_lesson_ids: [],
    completed_lesson_ids: [],
  });
  const masteryRef = useRef<Partial<Record<CodingConcept, ConceptMastery>>>({});

  async function accountUnavailable(): Promise<never> {
    throw new Error('Hesabını ve sınıfını açmak için sayfayı yenileyip yerel kaydı yeniden dene.');
  }

  const value: SessionContextValue = {
    session,
    async setWelcomeSeen(seen) {
      setSession((current) => ({ ...current, welcome_seen: seen ? 1 : 0 }));
    },
    async recordVisit(id) {
      setSession((current) => ({ ...current, last_game_id: id }));
    },
    async continueAsGuest() {
      setSession((current) => ({ ...current, auth_mode: 'guest', welcome_seen: 1 }));
    },
    register: accountUnavailable,
    login: accountUnavailable,
    async logout() {
      setSession((current) => ({ ...current, auth_mode: 'none' }));
    },
    async completeDemo(id) {
      setSession((current) => current.completed_game_ids.includes(id)
        ? current
        : { ...current, completed_game_ids: [...current.completed_game_ids, id], user_points: current.user_points + 100 });
    },
    async recordLesson(lesson, state) {
      const field = state === 'seen' ? 'seen_lesson_ids' : 'completed_lesson_ids';
      setSession((current) => {
        if (current[field].includes(lesson)) return current;
        return {
          ...current,
          [field]: [...current[field], lesson],
          user_points: state === 'completed' ? current.user_points + 150 : current.user_points,
        };
      });
    },
    joinClass: accountUnavailable,
    createClass: accountUnavailable,
    async leaveClass() {},
    async addPoints(_gameId, points) {
      const safe = Math.max(0, Math.round(points));
      setSession((current) => ({ ...current, user_points: current.user_points + safe }));
    },
    async getLeaderboard() {
      return null;
    },
    async getAllConceptMastery() {
      return ALL_CODING_CONCEPTS.map((concept) => masteryRef.current[concept] ?? {
        concept,
        level: 1,
        streak: 0,
        wrong_streak: 0,
        correct_count: 0,
        wrong_count: 0,
      });
    },
    async getConceptMastery(concept) {
      return masteryRef.current[concept] ?? {
        concept,
        level: 1,
        streak: 0,
        wrong_streak: 0,
        correct_count: 0,
        wrong_count: 0,
      };
    },
    async recordConceptResult(concept, correct, pointsIfCorrect) {
      const current = masteryRef.current[concept] ?? {
        concept,
        level: 1 as SkillLevel,
        streak: 0,
        wrong_streak: 0,
        correct_count: 0,
        wrong_count: 0,
      };
      let level: SkillLevel = current.level;
      let streak = current.streak;
      let wrong_streak = current.wrong_streak;
      let correct_count = current.correct_count;
      let wrong_count = current.wrong_count;
      let leveledUp = false;
      let leveledDown = false;
      if (correct) {
        correct_count += 1;
        wrong_streak = 0;
        streak += 1;
        if (streak >= 2 && level < 4) {
          level = (level + 1) as SkillLevel;
          streak = 0;
          leveledUp = true;
        }
      } else {
        wrong_count += 1;
        streak = 0;
        wrong_streak += 1;
        if (wrong_streak >= 2 && level > 1) {
          level = (level - 1) as SkillLevel;
          wrong_streak = 0;
          leveledDown = true;
        }
      }
      const next: ConceptMastery = { concept, level, streak, wrong_streak, correct_count, wrong_count };
      masteryRef.current[concept] = next;
      const safePoints = correct ? Math.max(0, Math.round(pointsIfCorrect)) : 0;
      if (safePoints > 0) {
        setSession((cur) => ({ ...cur, user_points: cur.user_points + safePoints }));
      }
      return {
        ...next,
        leveledUp,
        leveledDown,
        awardedPoints: safePoints,
        totalPoints: session.user_points + safePoints,
      };
    },
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Oturum sağlayıcısı bulunamadı.');
  return value;
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: colors.sand, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 20 },
});
