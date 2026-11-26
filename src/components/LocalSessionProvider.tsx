import { Suspense, type PropsWithChildren } from 'react';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { initializeDatabase } from '../data/storage';
import { SessionProvider } from '../SessionProvider';
import { LoadingScreen } from './ui';

function SQLiteSession({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  return <SessionProvider database={database}>{children}</SessionProvider>;
}

export function LocalSessionProvider({ children }: PropsWithChildren) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SQLiteProvider databaseName="codebuddy-demo.db" onInit={initializeDatabase} useSuspense>
        <SQLiteSession>{children}</SQLiteSession>
      </SQLiteProvider>
    </Suspense>
  );
}
