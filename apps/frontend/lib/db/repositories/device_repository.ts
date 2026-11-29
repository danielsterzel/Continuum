import { SQLiteDBConnection } from "@capacitor-community/sqlite";
import type { Device } from "@/lib/types/Device";
import { EntityType } from "@/lib/types/EntityType";
import { persistDatabase, renameColumnIfNeeded } from "../database";

export class DeviceRepository {
  private db: SQLiteDBConnection;

  constructor(dbConnection: SQLiteDBConnection) {
    this.db = dbConnection;
  }

  async initTable(): Promise<void> {
    await this.db.execute(
      `
            CREATE TABLE IF NOT EXISTS devices (
                id TEXT PRIMARY KEY NOT NULL,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                last_seen TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                deleted_at TEXT,
                expected_version INTEGER NOT NULL DEFAULT 0,

                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            );
        `,
    );

    await renameColumnIfNeeded(
      this.db,
      "devices",
      "version",
      "expected_version",
    );

    const columns = await this.db.query("PRAGMA table_info(devices);");
    if (!columns.values?.some((column) => column.name === "updated_at")) {
      await this.db.execute("ALTER TABLE devices ADD COLUMN updated_at TEXT;");
      await this.db.execute("UPDATE devices SET updated_at = last_seen;");
      await persistDatabase();
    }
  }
  async add(device: Device): Promise<void> {
    await this.db.run(
      `
    INSERT INTO devices (
      id,
      user_id,
      name,
      last_seen,
      updated_at,
      deleted_at,
      expected_version
    )
    VALUES (?, ?, ?, ?, ?, ?, ?);
    `,
      [
        device.id,
        device.userId,
        device.name,
        device.lastSeen,
        device.updatedAt,
        device.deletedAt,
        device.expectedVersion,
      ],
    );
    await persistDatabase();
  }

  async get(userId: string): Promise<Device | null> {
    const result = await this.db.query(
      `
      SELECT *
      FROM devices
      WHERE user_id = ?
        AND deleted_at IS NULL
      ORDER BY updated_at DESC
      LIMIT 1;
    `,
      [userId],
    );

    const row = result.values?.[0];

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      lastSeen: row.last_seen,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      expectedVersion: row.expected_version,
      entityType: EntityType.Device,
    };
  }

  async remove(deviceId: string): Promise<void> {
    await this.db.run("DELETE FROM devices WHERE id = ?;", [deviceId]);
    await persistDatabase();
  }
}
