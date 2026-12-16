import { StorageAdapter } from "./adapter";
import { JsonStorageAdapter } from "./json-adapter";
import { PostgresStorageAdapter } from "./postgres-adapter";

let storageInstance: StorageAdapter | null = null;

function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.STORAGE_POSTGRES_URL,
    process.env.STORAGE_DATABASE_URL,
  ];
  return candidates.find((val) => val && val.trim() !== "");
}

/**
 * Returns the configured storage adapter.
 * Uses PostgreSQL if DATABASE_URL or Vercel/Supabase Postgres URL is configured, otherwise uses local JSON adapter.
 */
export function getStorage(): StorageAdapter {
  if (storageInstance) {
    return storageInstance;
  }

  const databaseUrl = resolveDatabaseUrl();

  if (databaseUrl) {
    storageInstance = new PostgresStorageAdapter(databaseUrl);
  } else {
    storageInstance = new JsonStorageAdapter();
  }

  return storageInstance;
}

export function isPostgresConfigured(): boolean {
  return Boolean(resolveDatabaseUrl());
}

export * from "./adapter";
export * from "./json-adapter";
