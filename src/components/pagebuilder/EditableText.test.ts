import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

// The direct DOM assignment is the security boundary for previously saved markup.
test("stored rich text is sanitized before synchronizing the editable element", () => {
  const source = readFileSync(new URL("./EditableText.tsx", import.meta.url), "utf8");
  const synchronization = source.match(/const next = ([^;]+);\s+if \(el\.innerHTML !== next\) el\.innerHTML = next;/);
  assert.equal(synchronization?.[1], 'sanitize(value ?? "")');
});
