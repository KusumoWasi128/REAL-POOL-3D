import { SaveDataV1 } from '../types/game';
import { database } from './Database';
import { createDefaultSaveData, MigrationManager } from './MigrationManager';
import { BackupManager } from './BackupManager';

const LOCAL_PREFS_KEY = 'real_pool_3d_prefs_v1';
const SHADOW_BACKUP_KEY = 'real_pool_3d_recovery_backup_v1';

export class SaveManager {
  private current: SaveDataV1 = createDefaultSaveData();
  private saveTimer: number | null = null;
  private listeners = new Set<(data: SaveDataV1) => void>();

  async load(): Promise<SaveDataV1> {
    try {
      const dbData = await database.readSave<unknown>();
      if (dbData) {
        this.current = MigrationManager.migrateOrRecover(dbData);
      } else {
        // Check shadow backup in localStorage if IndexedDB was empty
        const shadow = localStorage.getItem(SHADOW_BACKUP_KEY);
        if (shadow) {
          const parsed = JSON.parse(shadow);
          this.current = MigrationManager.migrateOrRecover(parsed);
          await database.writeSave(this.current);
        } else {
          this.current = createDefaultSaveData();
          await database.writeSave(this.current);
        }
      }
    } catch {
      // Fallback to localStorage recovery if IndexedDB is blocked
      try {
        const shadow = localStorage.getItem(SHADOW_BACKUP_KEY);
        this.current = shadow ? MigrationManager.migrateOrRecover(JSON.parse(shadow)) : createDefaultSaveData();
      } catch {
        this.current = createDefaultSaveData();
      }
    }
    this.syncLocalPrefs();
    this.notify();
    return this.current;
  }

  getState(): SaveDataV1 {
    return this.current;
  }

  subscribe(fn: (data: SaveDataV1) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn(this.current));
  }

  update(mutator: (draft: SaveDataV1) => void, immediate = false): SaveDataV1 {
    const cloned = structuredClone(this.current);
    mutator(cloned);
    cloned.updatedAt = Date.now();
    this.current = cloned;
    this.syncLocalPrefs();
    this.notify();
    this.scheduleWrite(immediate);
    return this.current;
  }

  replaceAll(next: SaveDataV1): void {
    this.current = MigrationManager.migrateOrRecover(next);
    this.current.updatedAt = Date.now();
    this.syncLocalPrefs();
    this.notify();
    this.scheduleWrite(true);
  }

  async resetWithAutoBackup(): Promise<void> {
    BackupManager.downloadSaveFile(this.current, 'real-pool-3d-pre-reset-backup');
    const fresh = createDefaultSaveData();
    this.current = fresh;
    await database.clearSave();
    await database.writeSave(fresh);
    localStorage.setItem(SHADOW_BACKUP_KEY, JSON.stringify(fresh));
    this.syncLocalPrefs();
    this.notify();
  }

  private syncLocalPrefs(): void {
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(this.current.settings));
      localStorage.setItem(SHADOW_BACKUP_KEY, JSON.stringify(this.current));
    } catch {
      // Ignore storage quota errors
    }
  }

  private scheduleWrite(immediate: boolean): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (immediate) {
      void this.flush();
    } else {
      this.saveTimer = window.setTimeout(() => {
        this.saveTimer = null;
        void this.flush();
      }, 250);
    }
  }

  async flush(): Promise<void> {
    try {
      await database.writeSave(this.current);
    } catch {
      // Shadow backup in localStorage already preserved
    }
  }
}

export const saveManager = new SaveManager();
