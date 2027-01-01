import type { SupabaseClient } from "@supabase/supabase-js";

export type AccessLevel = "starter" | "professional";
export const LEVEL_LABEL: Record<AccessLevel, string> = { starter: "Starter", professional: "Professional" };

export interface PlanItem {
  item_type: "feature_pdf" | "section";
  item_id: string;
  item_label: string;
  level: AccessLevel;
}

export interface PlanChange extends Omit<PlanItem, "level"> {
  old_level: AccessLevel;
  new_level: AccessLevel;
}

/** Unsaved picks, keyed by draftKey(). */
export type PlanDraft = Record<string, AccessLevel>;

export const draftKey = (item: Pick<PlanItem, "item_type" | "item_id">) => `${item.item_type}:${item.item_id}`;

export const draftLevel = (item: PlanItem, draft: PlanDraft) => draft[draftKey(item)] ?? item.level;

/** Records a pick; picking the saved level again removes the unsaved change. */
export function setDraftLevel(draft: PlanDraft, items: PlanItem[], level: AccessLevel): PlanDraft {
  const next = { ...draft };
  for (const item of items) {
    if (item.level === level) delete next[draftKey(item)];
    else next[draftKey(item)] = level;
  }
  return next;
}

export function pendingChanges(items: PlanItem[], draft: PlanDraft): PlanChange[] {
  return items
    .filter((item) => draftLevel(item, draft) !== item.level)
    .map(({ level, ...item }) => ({ ...item, old_level: level, new_level: draftLevel({ ...item, level }, draft) }));
}

const TARGET = {
  feature_pdf: { table: "feature_pdfs", key: "id", column: "access_level" },
  section: { table: "plan_access_sections", key: "section_key", column: "default_level" },
} as const;

/**
 * Saves the changes, then writes one history row for each change that really saved.
 * A row someone else already changed (or that was deleted) is reported as failed.
 */
export async function savePlanChanges(client: SupabaseClient<any>, adminId: string, changes: PlanChange[]) {
  const saved: PlanChange[] = [];
  const failed: PlanChange[] = [];

  for (const type of ["section", "feature_pdf"] as const) {
    const { table, key, column } = TARGET[type];
    for (const newLevel of ["starter", "professional"] as const) {
      const group = changes.filter((c) => c.item_type === type && c.new_level === newLevel);
      if (!group.length) continue;
      const values = type === "section" ? { [column]: newLevel, updated_at: new Date().toISOString() } : { [column]: newLevel };
      const { data, error } = await client
        .from(table)
        .update(values)
        .in(key, group.map((c) => c.item_id))
        .eq(column, group[0].old_level)
        .select(key);
      const updated = new Set(error ? [] : (data as unknown as Record<string, string>[]).map((row) => row[key]));
      for (const change of group) (updated.has(change.item_id) ? saved : failed).push(change);
    }
  }

  let historyError = false;
  if (saved.length) {
    const { error } = await client.from("plan_access_changes").insert(saved.map((c) => ({ ...c, admin_id: adminId })));
    historyError = !!error;
  }

  return { saved, failed, historyError };
}
