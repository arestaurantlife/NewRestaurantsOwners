import { test } from "node:test";
import { strict as assert } from "node:assert";
import { pendingChanges, PlanItem, savePlanChanges, setDraftLevel } from "./planAccess";

const pdf = (id: string): PlanItem => ({ item_type: "feature_pdf", item_id: id, item_label: id, level: "starter" });

test("only levels that differ from the saved level count as unsaved changes", () => {
  const items = [pdf("a"), pdf("b")];
  let draft = setDraftLevel({}, items, "professional");
  draft = setDraftLevel(draft, [items[1]], "starter");
  assert.deepEqual(pendingChanges(items, draft), [
    { item_type: "feature_pdf", item_id: "a", item_label: "a", old_level: "starter", new_level: "professional" },
  ]);
});

test("history gets one row per saved change and none for a change that did not save", async () => {
  const history: unknown[] = [];
  // Only "a" is accepted by the database; "b" matches no row.
  const client = {
    from: () => ({
      update: () => ({ in: () => ({ eq: () => ({ select: async () => ({ data: [{ id: "a" }], error: null }) }) }) }),
      insert: async (rows: unknown[]) => { history.push(...rows); return { error: null }; },
    }),
  };
  const items = [pdf("a"), pdf("b")];
  const changes = pendingChanges(items, setDraftLevel({}, items, "professional"));

  const result = await savePlanChanges(client as never, "admin-1", changes);

  assert.deepEqual(history, [
    { admin_id: "admin-1", item_type: "feature_pdf", item_id: "a", item_label: "a", old_level: "starter", new_level: "professional" },
  ]);
  assert.deepEqual(result.failed.map((c) => c.item_id), ["b"]);
});
