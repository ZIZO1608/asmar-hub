// Activity log + undo/redo.
// Every change is recorded as a list of steps. A "rows" step stores the rows
// before and after; undo puts the table back to `before`, redo to `after`.
import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { db } from "./db";
import type { ActivityRow } from "./db-types";

type Row = Record<string, unknown>;
export type TableName =
  | "cars" | "parts" | "car_parts_compatibility" | "car_year_ranges" | "part_year_ranges"
  | "expenses" | "sales" | "orders" | "order_items" | "app_settings";

export type Step =
  | { kind: "rows"; table: TableName; pk: string[]; before: Row[]; after: Row[] }
  | { kind: "order"; orderId: string; op: "create" | "cancel" | "reactivate" }
  | { kind: "payment"; orderId: string; before: number; after: number };

export type LogInput = { action: string; entity: string; entityId?: string | null; summary: string; steps: Step[] };
export type LogEntry = { id: number; summary: string; steps: Step[] };

// ---------- session undo / redo stacks ----------
let undoStack: LogEntry[] = [];
let redoStack: LogEntry[] = [];
let busy = false;
const listeners = new Set<() => void>();
let snapshot = { canUndo: false, canRedo: false, busy: false, undoLabel: "", redoLabel: "" };
const emit = () => {
  snapshot = {
    canUndo: undoStack.length > 0, canRedo: redoStack.length > 0, busy,
    undoLabel: undoStack.at(-1)?.summary ?? "", redoLabel: redoStack.at(-1)?.summary ?? "",
  };
  listeners.forEach((l) => l());
};
export function useHistory() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => snapshot, () => snapshot);
}

let qc: QueryClient | null = null;
export const bindQueryClient = (c: QueryClient) => { qc = c; };
const refresh = () => qc?.invalidateQueries();

// ---------- recording ----------
export async function logActivity(input: LogInput, undoable = true): Promise<void> {
  const { data, error } = await db.from("activity_log").insert({
    action: input.action, entity: input.entity, entity_id: input.entityId ?? null, summary: input.summary,
    changes: input.steps.length ? input.steps : null,
  }).select("id").single();
  if (error) { console.error("activity log:", error.message); return; }
  if (undoable && input.steps.length) {
    undoStack = [...undoStack.slice(-49), { id: data.id, summary: input.summary, steps: input.steps }];
    redoStack = [];
    emit();
  }
}

const pkOf = (pk: string[], r: Row) => pk.map((k) => String(r[k])).join("|");

/** Load rows of `table` where each key in `match` equals the value (or is in the list). */
export async function fetchRows(table: TableName, match: Record<string, string | string[]>): Promise<Row[]> {
  let q = db.from(table).select("*") as unknown as { eq: (k: string, v: string) => typeof q; in: (k: string, v: string[]) => typeof q } & PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
  for (const [k, v] of Object.entries(match)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

// ---------- applying ----------
async function setRows(step: Extract<Step, { kind: "rows" }>, target: Row[], other: Row[]) {
  const keep = new Set(target.map((r) => pkOf(step.pk, r)));
  const remove = other.filter((r) => !keep.has(pkOf(step.pk, r)));
  const t = db.from(step.table) as unknown as {
    delete: () => { match: (m: Row) => PromiseLike<{ error: { message: string } | null }> };
    upsert: (rows: Row[], o: { onConflict: string }) => PromiseLike<{ error: { message: string } | null }>;
  };
  for (const r of remove) {
    const m: Row = {};
    for (const k of step.pk) m[k] = r[k];
    const { error } = await t.delete().match(m);
    if (error) throw new Error(error.message);
  }
  if (target.length) {
    const { error } = await t.upsert(target, { onConflict: step.pk.join(",") });
    if (error) throw new Error(error.message);
  }
}

async function applyStep(step: Step, dir: "undo" | "redo") {
  if (step.kind === "rows") {
    return dir === "undo" ? setRows(step, step.before, step.after) : setRows(step, step.after, step.before);
  }
  if (step.kind === "payment") {
    const { error } = await db.rpc("set_order_payment", { p_id: step.orderId, p_paid: dir === "undo" ? step.before : step.after });
    if (error) throw new Error(error.message);
    return;
  }
  // order: create/reactivate are undone by cancelling; cancel is undone by reactivating.
  const forwardCancels = step.op === "cancel";
  const cancelNow = dir === "undo" ? !forwardCancels : forwardCancels;
  const { error } = await db.rpc(cancelNow ? "cancel_order" : "reactivate_order", { p_id: step.orderId });
  if (error) throw new Error(error.message);
}

async function applyEntry(entry: LogEntry, dir: "undo" | "redo") {
  const steps = dir === "undo" ? [...entry.steps].reverse() : entry.steps;
  for (const s of steps) await applyStep(s, dir);
  await db.from("activity_log").update({ undone: dir === "undo" }).eq("id", entry.id);
  await db.from("activity_log").insert({
    action: dir, entity: "history", entity_id: String(entry.id),
    summary: `${dir === "undo" ? "تراجع عن" : "إعادة"}: ${entry.summary}`,
  });
}

async function guarded(fn: () => Promise<void>) {
  if (busy) return;
  busy = true; emit();
  try { await fn(); } finally { busy = false; emit(); await refresh(); }
}

export const undo = () => guarded(async () => {
  const e = undoStack.at(-1); if (!e) return;
  await applyEntry(e, "undo");
  undoStack = undoStack.slice(0, -1); redoStack = [...redoStack, e];
});

export const redo = () => guarded(async () => {
  const e = redoStack.at(-1); if (!e) return;
  await applyEntry(e, "redo");
  redoStack = redoStack.slice(0, -1); undoStack = [...undoStack, e];
});

/** Undo or redo any entry from the activity log page. */
export const toggleLogEntry = (row: ActivityRow) => guarded(async () => {
  const entry: LogEntry = { id: row.id, summary: row.summary, steps: (row.changes as Step[] | null) ?? [] };
  if (!entry.steps.length) throw new Error("هذه العملية لا يمكن التراجع عنها");
  await applyEntry(entry, row.undone ? "redo" : "undo");
  undoStack = undoStack.filter((x) => x.id !== row.id);
  redoStack = redoStack.filter((x) => x.id !== row.id);
});

// ---------- logged writes ----------
type Meta = { action?: string; entity: string; summary: string };

export async function loggedInsert(table: TableName, pk: string[], rows: Row[], meta: Meta): Promise<Row[]> {
  const t = db.from(table) as unknown as { insert: (r: Row[]) => { select: (s: string) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }> } };
  const { data, error } = await t.insert(rows).select("*");
  if (error) throw new Error(error.message);
  const after = data ?? [];
  await logActivity({ action: meta.action ?? "create", entity: meta.entity, entityId: after.length === 1 ? String(after[0]![pk[0]!]) : null, summary: meta.summary, steps: [{ kind: "rows", table, pk, before: [], after }] });
  return after;
}

export async function loggedUpdate(table: TableName, pk: string[], match: Record<string, string | string[]>, patch: Row, meta: Meta) {
  const before = await fetchRows(table, match);
  if (!before.length) return;
  let q = (db.from(table) as unknown as { update: (p: Row) => unknown }).update(patch) as { eq: (k: string, v: string) => typeof q; in: (k: string, v: string[]) => typeof q } & PromiseLike<{ error: { message: string } | null }>;
  for (const [k, v] of Object.entries(match)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
  const { error } = await q;
  if (error) throw new Error(error.message);
  const after = await fetchRows(table, match);
  await logActivity({ action: meta.action ?? "update", entity: meta.entity, entityId: before.length === 1 ? String(before[0]![pk[0]!]) : null, summary: meta.summary, steps: [{ kind: "rows", table, pk, before, after }] });
}

export async function loggedDelete(table: TableName, pk: string[], match: Record<string, string | string[]>, meta: Meta) {
  const before = await fetchRows(table, match);
  if (!before.length) return;
  let q = (db.from(table) as unknown as { delete: () => unknown }).delete() as { eq: (k: string, v: string) => typeof q; in: (k: string, v: string[]) => typeof q } & PromiseLike<{ error: { message: string } | null }>;
  for (const [k, v] of Object.entries(match)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
  const { error } = await q;
  if (error) throw new Error(error.message);
  await logActivity({ action: meta.action ?? "delete", entity: meta.entity, entityId: before.length === 1 ? String(before[0]![pk[0]!]) : null, summary: meta.summary, steps: [{ kind: "rows", table, pk, before, after: [] }] });
}

/** Snapshot of everything a part owns, so deleting/editing it can be undone. */
export async function partSnapshot(partIds: string[]) {
  const [parts, compat, ranges, sales, items] = await Promise.all([
    fetchRows("parts", { id: partIds }),
    fetchRows("car_parts_compatibility", { part_id: partIds }),
    fetchRows("part_year_ranges", { part_id: partIds }),
    fetchRows("sales", { part_id: partIds }),
    fetchRows("order_items", { part_id: partIds }),
  ]);
  return { parts, compat, ranges, sales, items };
}
export type PartSnap = Awaited<ReturnType<typeof partSnapshot>>;

/** What the database looks like after deleting the parts in `a` (sales keep their rows, unlinked). */
export const deletedSnapshot = (a: PartSnap): PartSnap => ({
  parts: [], compat: [], ranges: [],
  sales: a.sales.map((s) => ({ ...s, part_id: null })),
  items: a.items.map((s) => ({ ...s, part_id: null })),
});

/** Steps that turn snapshot `a` into snapshot `b` (forward, FK-safe order). */
export function partSteps(a: PartSnap, b: PartSnap): Step[] {
  const deleting = b.parts.length < a.parts.length;
  const partStep: Step = { kind: "rows", table: "parts", pk: ["id"], before: a.parts, after: b.parts };
  const links: Step[] = [
    { kind: "rows", table: "car_parts_compatibility", pk: ["car_id", "part_id"], before: a.compat, after: b.compat },
    { kind: "rows", table: "part_year_ranges", pk: ["part_id", "year_range_id"], before: a.ranges, after: b.ranges },
  ];
  const refs: Step[] = [
    { kind: "rows", table: "sales", pk: ["id"], before: a.sales, after: b.sales },
    { kind: "rows", table: "order_items", pk: ["id"], before: a.items, after: b.items },
  ];
  // Create/edit: part first, then its links. Delete: references and links first, then the part.
  const all = deleting ? [...refs, ...links, partStep] : [partStep, ...links];
  return all.filter((s) => s.kind !== "rows" || s.before.length || s.after.length);
}
