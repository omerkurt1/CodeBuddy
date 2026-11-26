import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';
import { LoadingScreen, PrimaryButton, ErrorMessage } from './components/ui';
import {
  enterGuest as dbEnterGuest,
  loginMember as dbLoginMember,
  logoutSession as dbLogoutSession,
  markDemoCompleted as dbMarkDemoCompleted,
  readSession,
  registerMember as dbRegisterMember,
  saveLastGame,
  saveWelcome,
  type Session,
} from './data/storage';
import { colors } from './theme';

type SessionContextValue = {
  session: Session;
  setWelcomeSeen: (seen: boolean) => Promise<void>;
  recordVisit: (id: string) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  completeDemo: (gameId: string) => Promise<void>;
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

  const register = useCallback(async (name: string, email: string, password: string) => {
    await dbRegisterMember(database, name, email, password);
    await reload();
  }, [database, reload]);

  const login = useCallback(async (email: string, password: string) => {
    await dbLoginMember(database, email, password);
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
      value={{ session, setWelcomeSeen, recordVisit, continueAsGuest, register, login, logout, completeDemo }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('Oturum sağlayıcısı bulunamadı.');
  return value;
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: colors.sand, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 20 },
});
