// Drizzle schema for this space.
//
// task_signals: one row per task Muse has signalled with task_start and
// not yet ended with task_end. A row expires 60 minutes after its last
// task_start (the 45-minute re-send refreshes updated_at), so a missed
// task_end never leaves the resident stuck at the desk.
//
// signal_meta: key/value instants (epoch ms). Currently only
// "last_start_at" — when the most recent *new* task began — which the
// room uses to notice a task that started and ended between two polls.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const taskSignals = sqliteTable("task_signals", {
  id: text("id").primaryKey(),
  startedAt: integer("started_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const signalMeta = sqliteTable("signal_meta", {
  key: text("key").primaryKey(),
  value: integer("value").notNull(),
});
