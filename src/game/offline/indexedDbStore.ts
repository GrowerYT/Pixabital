/**
 * Persistent On-Device Storage Adapter for Alteria Offline Local Host.
 *
 * Uses IndexedDB in browser/Android WebView (APK Mint) environments with a safe
 * in-memory / localStorage fallback, plus a pure MemoryOfflineKvStore for unit tests.
 */

export interface OfflineKvStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  entries(): Promise<Array<[string, unknown]>>;
  clear(): Promise<void>;
}

const DB_NAME = 'alteria_offline_local_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const LS_PREFIX = 'alteria_offline_kv_';

export class MemoryOfflineKvStore implements OfflineKvStore {
  private map = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | null> {
    if (!this.map.has(key)) return null;
    return structuredClone(this.map.get(key)) as T;
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.map.set(key, structuredClone(value));
  }

  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }

  async entries(): Promise<Array<[string, unknown]>> {
    return Array.from(this.map.entries()).map(([k, v]) => [k, structuredClone(v)]);
  }

  async clear(): Promise<void> {
    this.map.clear();
  }
}

export class IndexedDbOfflineStore implements OfflineKvStore {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryFallback = new Map<string, unknown>();

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async get<T>(key: string): Promise<T | null> {
    const db = await this.openDb();
    if (!db) {
      if (this.memoryFallback.has(key)) {
        return structuredClone(this.memoryFallback.get(key)) as T;
      }
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_PREFIX + key) : null;
        if (raw) return JSON.parse(raw) as T;
      } catch {
        // ignore storage quota/security errors
      }
      return null;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async set<T>(key: string, value: T): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      this.memoryFallback.set(key, structuredClone(value));
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
        }
      } catch {
        // ignore quota errors
      }
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async delete(key: string): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      this.memoryFallback.delete(key);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(LS_PREFIX + key);
        }
      } catch {
        // ignore
      }
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async entries(): Promise<Array<[string, unknown]>> {
    const db = await this.openDb();
    if (!db) {
      const out = new Map<string, unknown>(this.memoryFallback);
      try {
        if (typeof localStorage !== 'undefined') {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(LS_PREFIX)) {
              const logicalKey = k.slice(LS_PREFIX.length);
              if (!out.has(logicalKey)) {
                const raw = localStorage.getItem(k);
                if (raw) out.set(logicalKey, JSON.parse(raw));
              }
            }
          }
        }
      } catch {
        // ignore
      }
      return Array.from(out.entries());
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const results: Array<[string, unknown]> = [];
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            results.push([String(cursor.key), cursor.value]);
            cursor.continue();
          } else {
            resolve(results);
          }
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    this.memoryFallback.clear();
    try {
      if (typeof localStorage !== 'undefined') {
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(LS_PREFIX)) toRemove.push(k);
        }
        for (const k of toRemove) localStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}
