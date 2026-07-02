// In-memory connector state. Resets on server restart — fine for a local demo of what a
// real EHR sync integration's status/logging surface would look like.
export interface SyncLogEntry {
  timestamp: string;
  provider: string;
  message: string;
  newSessions: number;
  newClients: number;
}

interface EhrState {
  connected: boolean;
  provider: string;
  lastSyncAt: string | null;
  log: SyncLogEntry[];
}

export const ehrState: EhrState = {
  connected: true,
  provider: "SimplePractice",
  lastSyncAt: null,
  log: [],
};

export function recordSync(entry: SyncLogEntry) {
  ehrState.lastSyncAt = entry.timestamp;
  ehrState.log.unshift(entry);
  ehrState.log = ehrState.log.slice(0, 25);
}
