const DB_NAME = 'real-pool-3d-db';
const DB_VERSION = 1;
const STORE_SAVE = 'save_state';
const PRIMARY_KEY = 'primary_save';

export class Database {
  private db: IDBDatabase | null = null;

  async init(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SAVE)) {
          db.createObjectStore(STORE_SAVE, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('Failed to open IndexedDB'));
      };
    });
  }

  async readSave<T>(): Promise<T | null> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SAVE, 'readonly');
      const store = tx.objectStore(STORE_SAVE);
      const req = store.get(PRIMARY_KEY);
      req.onsuccess = () => {
        resolve(req.result ? (req.result.data as T) : null);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async writeSave<T>(data: T): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SAVE, 'readwrite');
      const store = tx.objectStore(STORE_SAVE);
      store.put({ key: PRIMARY_KEY, data, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
    });
  }

  async clearSave(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SAVE, 'readwrite');
      tx.objectStore(STORE_SAVE).delete(PRIMARY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const database = new Database();
