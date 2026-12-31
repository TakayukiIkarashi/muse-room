// Actions for Muse Room.
//
// The room's resident works at the desk while Muse is on a task. Muse
// signals that with task_start / task_end (one alphanumeric id per task,
// the same id for both, re-sent every 45 minutes on long tasks); the page
// polls get_state every second and drives the resident from it:
// startled -> rush to the desk -> work, then a breather and away.
//
// Several tasks may run at once: the resident works while at least one
// signal is active. A signal expires 60 minutes after its last
// task_start, so a missed task_end cannot pin the resident to the desk.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { eq, lt } from "drizzle-orm";
import * as schema from "./schema";

const EXPIRY_MS = 60 * 60 * 1000;
const LAST_START_KEY = "last_start_at";

const idArg = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "id must be alphanumeric (letters, digits, - or _)"),
});

const stateResponse = z.object({
  working: z.boolean(),
  activeCount: z.number().int(),
  /** Epoch seconds of the most recent task_start among active tasks; 0 when idle. */
  onAt: z.number(),
  /** Epoch seconds when the most recent new task began; 0 if none ever. */
  lastStartAt: z.number(),
  /** Server clock, epoch seconds, so the page can align its own clock. */
  serverNow: z.number(),
});
type RoomState = z.infer<typeof stateResponse>;

async function readState(ctx: Ctx): Promise<RoomState> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  // Expire stale signals on every read/write so state is always current.
  await db.delete(schema.taskSignals).where(lt(schema.taskSignals.updatedAt, now - EXPIRY_MS));
  const active = await db.select().from(schema.taskSignals);
  const [meta] = await db
    .select()
    .from(schema.signalMeta)
    .where(eq(schema.signalMeta.key, LAST_START_KEY));
  return {
    working: active.length > 0,
    activeCount: active.length,
    onAt: active.length ? Math.max(...active.map((r) => r.updatedAt)) / 1000 : 0,
    lastStartAt: meta ? meta.value / 1000 : 0,
    serverNow: now / 1000,
  };
}

export const Actions = {
  task_start: defineAction({
    description:
      "Signal that Muse has started a task: the room's resident hurries to the desk and works. Call once before starting work, with a fresh alphanumeric id per task (e.g. task-a1); call again with the same id every 45 minutes on long tasks to keep it alive (signals expire after 60 minutes), and pair it with task_end using the same id.",
    request: idArg,
    response: stateResponse.extend({
      id: z.string(),
      /** True when this id was already active (a continuation re-send). */
      continued: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = Date.now();
      await db
        .delete(schema.taskSignals)
        .where(lt(schema.taskSignals.updatedAt, now - EXPIRY_MS));
      const [existing] = await db
        .select()
        .from(schema.taskSignals)
        .where(eq(schema.taskSignals.id, args.id));
      if (existing) {
        await db
          .update(schema.taskSignals)
          .set({ updatedAt: now })
          .where(eq(schema.taskSignals.id, args.id));
      } else {
        await db.insert(schema.taskSignals).values({
          id: args.id,
          startedAt: now,
          updatedAt: now,
        });
        await db
          .insert(schema.signalMeta)
          .values({ key: LAST_START_KEY, value: now })
          .onConflictDoUpdate({ target: schema.signalMeta.key, set: { value: now } });
      }
      ctx.invalidateQueries();
      return { ...(await readState(ctx)), id: args.id, continued: Boolean(existing) };
    },
  }),

  task_end: defineAction({
    description:
      "Signal that the task with this id is over (finished, failed, or paused waiting for the user): when no active tasks remain, the resident takes a breather and leaves the desk. Use the same id as the matching task_start.",
    request: idArg,
    response: stateResponse.extend({
      id: z.string(),
      /** True when this id was active and has now been removed. */
      ended: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const removed = await db
        .delete(schema.taskSignals)
        .where(eq(schema.taskSignals.id, args.id))
        .returning({ id: schema.taskSignals.id });
      ctx.invalidateQueries();
      return { ...(await readState(ctx)), id: args.id, ended: removed.length > 0 };
    },
  }),

  get_state: defineAction({
    description:
      "Read whether Muse is currently on a task (any unexpired task_start without its task_end), for the room page's 1-second polling.",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx) {
      return readState(ctx);
    },
  }),
} satisfies ActionsModule;
