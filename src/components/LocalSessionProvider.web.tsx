import { useEffect, useState, type PropsWithChildren } from 'react';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';
import { SessionProvider } from '../SessionProvider';
import { initializeDatabase } from '../data/storage';
import { colors, fonts } from '../theme';
import { Copy, LoadingScreen, PrimaryButton, Wordmark } from './ui';

type Startup = {
  database: Promise<SQLiteDatabase>;
  blocked: Promise<void>;
};

declare global {
  interface Window {
    codeBuddyDatabaseStartup?: Startup;
  }
}

function startDatabase(): Startup {
  let reportBlocked!: () => void;
  const blocked = new Promise<void>(resolve => { reportBlocked = resolve; });
  const database = new Promise<SQLiteDatabase>((resolve, reject) => {
    async function open() {
      try {
        const db = await openDatabaseAsync('codebuddy-demo.db');
        await initializeDatabase(db);
        resolve(db);
        return true;
      } catch (error) {
        // A tab running the previous version may still own the files without a Web Lock.
        if (!(error instanceof Error) || !/createSyncAccessHandle.*another open Access Handle/i.test(error.message)) {
          throw error;
        }
        reportBlocked();
        return false;
      }
    }

    async function holdDatabase() {
      if (await open()) {
        // Expo's web worker holds the OPFS pool until this document closes.
        await new Promise<void>(() => {});
      }
    }

    const retryDelay = () => new Promise(resolve => setTimeout(resolve, 1000));

    async function run() {
      const locks = navigator.locks;
      if (!locks) {
        while (!await open()) await retryDelay();
        return;
      }
      const name = 'codebuddy:sqlite-opfs';
      await locks.request(name, { ifAvailable: true }, lock => {
        if (lock) return holdDatabase();
        reportBlocked();
      });
      for (;;) {
        await locks.request(name, holdDatabase);
        // Release the lock between retries so an already-open tab can claim it after Fast Refresh.
        await retryDelay();
      }
    }

    void run().catch(reject);
  });
  return { database, blocked };
}

export function LocalSessionProvider({ children }: PropsWithChildren) {
  const [database, setDatabase] = useState<SQLiteDatabase>();
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    // Fast Refresh can remount this provider while the worker still owns the file.
    const startup = window.codeBuddyDatabaseStartup ??= startDatabase();
    void startup.blocked.then(() => { if (active) setBlocked(true); });
    void startup.database.then(
      db => { if (active) setDatabase(db); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, []);

  if (database) return <SessionProvider database={database}>{children}</SessionProvider>;
  if (!blocked && !failed) return <LoadingScreen />;

  return (
    <View style={styles.page}>
      <Wordmark />
      <Copy accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
        {failed ? 'Yerel kayıt açılamadı.' : 'CodeBuddy başka bir sekmede açık.'}
      </Copy>
      <Copy style={styles.description}>
        {failed ? 'Sayfayı yenileyip tekrar deneyebilirsin.' : 'Diğer CodeBuddy sekmesini kapattığında burası kendiliğinden açılır.'}
      </Copy>
      {failed && <PrimaryButton label="Sayfayı yenile" onPress={() => window.location.reload()} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.sand },
  title: { fontFamily: fonts.black, fontSize: 24, lineHeight: 32, textAlign: 'center' },
  description: { maxWidth: 360, color: colors.muted, textAlign: 'center' },
});
