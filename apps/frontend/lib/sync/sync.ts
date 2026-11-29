import type { SyncChangeWrite } from "../types/SyncChange";
import { SyncOperation } from "../types/SyncOperation";
import { enqueueChange, getPendingChanges, removeFromQueue } from "./queue";
import { EntityUnionType } from "../types/EntityUnion";
import { mapEntityToSync } from "../EntitySyncMapper";
import {
  DeviceNotActiveError,
  fetchSyncState,
  pushIconFileData,
  pushMediaData,
} from "../api/sync";
import { applySyncState } from "./apply_sync_state";
import { EntityType } from "../types/EntityType";
import { getLibrary } from "../db/services/library_service";
import { getMediaById } from "../db/services/media_service";
import { getFullFile } from "../files/LocalFileStorage";
import { getDatabase } from "../db/database";
import { DeviceRepository } from "../db/repositories/device_repository";
const BATCH_SIZE = 20;

function hasLaterEntityChange(
  changes: SyncChangeWrite[],
  currentIndex: number,
): boolean {
  const current = changes[currentIndex];
  return changes
    .slice(currentIndex + 1)
    .some(
      (change) =>
        change.entityType === current.entityType &&
        change.entityId === current.entityId,
    );
}

async function postSyncChanges(
  syncChangeWrites: SyncChangeWrite[],
  userId: string,
): Promise<void> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/sync/initiate/${userId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(syncChangeWrites),
    },
  );

  if (!res.ok) {
    if (res.status === 403) {
      throw new DeviceNotActiveError();
    }
    throw new Error(`SYNC: HTTP error ${res.status}`);
  }

  // TODO: Change so that icon is not downloaded everytime there is a change to library
  for (const [index, syncChangeWrite] of syncChangeWrites.entries()) {
    if (
      syncChangeWrite.entityType === EntityType.Library &&
      syncChangeWrite.operation !== SyncOperation.DELETE
    ) {
      if (hasLaterEntityChange(syncChangeWrites, index)) continue;

      const iconUrl = syncChangeWrite.payload.icon_url;
      if (typeof iconUrl !== "string" || !iconUrl) continue;

      const lib = await getLibrary(userId, syncChangeWrite.entityId);
      if (lib?.iconUrl !== iconUrl) continue;

      const localFile = await getFullFile(iconUrl);
      if (!localFile) continue;

      await pushIconFileData(localFile, iconUrl, userId);
    }

    if (
      syncChangeWrite.entityType === EntityType.Media &&
      syncChangeWrite.operation !== SyncOperation.DELETE
    ) {
      if (hasLaterEntityChange(syncChangeWrites, index)) continue;

      const filepath = syncChangeWrite.payload.filepath;
      const libraryId = syncChangeWrite.payload.library_id;

      if (typeof filepath !== "string" || typeof libraryId !== "string") {
        throw new Error("Media sync payload is missing filepath or library_id");
      }

      const currentMedia = await getMediaById(
        userId,
        libraryId,
        syncChangeWrite.entityId,
      );
      if (!currentMedia || currentMedia.filepath !== filepath) continue;

      const localFile = await getFullFile(filepath);
      if (!localFile) {
        throw new Error(`Local media file not found: ${filepath}`);
      }

      await pushMediaData(localFile, filepath, userId, libraryId);
    }
  }
}

export async function syncCycle(userId: string): Promise<void> {
  await batchAndSend(userId);

  const remainingChanges = await getPendingChanges(userId);

  if (remainingChanges.length > 0) {
    return;
  }

  const db = await getDatabase();
  const currentDevice = await new DeviceRepository(db).get(userId);
  if (!currentDevice) {
    throw new DeviceNotActiveError();
  }
  const state = await fetchSyncState(userId, currentDevice?.id);

  await applySyncState(state, userId);
}

export async function batchAndSend(userId: string): Promise<void> {
  const pendingChanges = await getPendingChanges(userId);

  if (pendingChanges.length === 0) {
    return;
  }

  const batch = pendingChanges.slice(0, BATCH_SIZE);

  const changes: SyncChangeWrite[] = batch.map((change) => ({
    id: change.id,
    deviceId: change.deviceId,
    entityType: change.entityType,
    entityId: change.entityId,
    operation: change.operation,
    version: change.version,
    payload: change.payload,
  }));

  await postSyncChanges(changes, userId);

  for (const change of batch) {
    await removeFromQueue(change.id);
  }
}

export async function queueEntityChange(
  entityArg: EntityUnionType,
  operation: SyncOperation,
  deviceId: string,
): Promise<void> {
  const { syncChange, entity } = mapEntityToSync(
    entityArg,
    operation,
    deviceId,
  );
  console.log("Mapped sync change procedding with adding to queue");
  console.log("Entity body: ", JSON.stringify(entity));
  console.log("SyncChange body: ", JSON.stringify(syncChange));
  await enqueueChange(syncChange);
}
