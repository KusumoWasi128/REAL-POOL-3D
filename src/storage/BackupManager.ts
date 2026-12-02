import { SaveDataV1 } from '../types/game';
import { MigrationManager } from './MigrationManager';

export interface SaveExportEnvelope {
  app: 'REAL_POOL_3D';
  exportedAt: string;
  schemaVersion: number;
  checksum: string;
  payload: SaveDataV1;
}

function computeChecksum(data: SaveDataV1): string {
  const str = JSON.stringify(data);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export class BackupManager {
  static exportToJSON(data: SaveDataV1): string {
    const envelope: SaveExportEnvelope = {
      app: 'REAL_POOL_3D',
      exportedAt: new Date().toISOString(),
      schemaVersion: data.schemaVersion,
      checksum: computeChecksum(data),
      payload: data,
    };
    return JSON.stringify(envelope, null, 2);
  }

  static downloadSaveFile(data: SaveDataV1, filenamePrefix = 'real-pool-3d-save'): void {
    const json = this.exportToJSON(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `${filenamePrefix}-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  static validateAndImport(rawJson: string): { ok: true; data: SaveDataV1; warning?: string } | { ok: false; error: string } {
    if (!rawJson || rawJson.length > 2_000_000) {
      return { ok: false, error: 'Save file is empty or exceeds maximum allowed size (2 MB).' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax in save file.' };
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Save file root must be a JSON object.' };
    }

    const env = parsed as Partial<SaveExportEnvelope>;
    if (env.app === 'REAL_POOL_3D' && env.payload) {
      const migrated = MigrationManager.migrateOrRecover(env.payload);
      const expected = computeChecksum(env.payload);
      const warning = env.checksum && env.checksum !== expected
        ? 'Checksum mismatch detected; recovered valid fields safely.'
        : undefined;
      return { ok: true, data: migrated, warning };
    }

    // Also allow raw SaveDataV1 import if profile exists
    if ('profile' in parsed && 'settings' in parsed) {
      return {
        ok: true,
        data: MigrationManager.migrateOrRecover(parsed),
        warning: 'Imported legacy format and upgraded to current schema.',
      };
    }

    return { ok: false, error: 'Unrecognized REAL POOL 3D save structure.' };
  }
}
