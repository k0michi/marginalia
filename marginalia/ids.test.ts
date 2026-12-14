import assert from "node:assert/strict";
import { test } from "node:test";
import { addIds, checkLedger, droppedEntries, follow, parseLedger, type CurrentIds, type Ledger } from "./ids.ts";

const ledger = (data: Partial<Ledger>): Ledger => ({ ids: [], renamed: {}, retired: [], ...data });
const current = (...ids: string[]): CurrentIds => new Map(ids.map((id) => [id, { file: "n.mdx" }]));
const messages = (problems: { message: string }[]) => problems.map(({ message }) => message);

test("ids in use must be recorded, and recorded ids must stay or be accounted for", () => {
  assert.deepEqual(messages(checkLedger(ledger({ ids: ["a", "b", "c", "d"], renamed: { b: "c" }, retired: ["d"] }), current("a", "c"), "ids.yaml")), []);
  assert.deepEqual(messages(checkLedger(ledger({ ids: ["a", "gone"] }), current("a", "fresh"), "ids.yaml")), [
    'New block id "fresh": run npm run ids to record it in content/ids.yaml',
    'Block id "gone" is gone: record it under renamed (gone: new-id) or retired',
  ]);
});

test("renamed and retired ids cannot come back, and renames must lead somewhere", () => {
  assert.deepEqual(messages(checkLedger(ledger({ ids: ["a", "b", "x"], renamed: { a: "b" }, retired: ["x"] }), current("a", "b", "x"), "ids.yaml")), [
    '"a" was renamed to "b" and cannot be used again',
    '"x" is retired and cannot be used again',
  ]);
  assert.deepEqual(messages(checkLedger(ledger({ ids: ["a", "b"], renamed: { a: "b", b: "a" } }), current(), "ids.yaml")), [
    'renamed: "a" leads to a cycle',
    'renamed: "b" leads to a cycle',
  ]);
  assert.deepEqual(messages(checkLedger(ledger({ ids: ["a"], renamed: { a: "nowhere" } }), current(), "ids.yaml")), [
    'renamed: "a" leads to "nowhere", which is neither in use nor retired',
  ]);
  assert.equal(follow({ renamed: { a: "b", b: "c" } }, "a"), "c");
});

test("new ids are appended and old entries cannot be dropped", () => {
  const { ledger: next, added } = addIds(ledger({ ids: ["b"] }), ["c", "a", "b"]);
  assert.deepEqual(next.ids, ["b", "a", "c"]);
  assert.deepEqual(added, ["a", "c"]);
  assert.deepEqual(droppedEntries(ledger({ ids: ["a", "b"], renamed: { a: "b" }, retired: ["b"] }), ledger({ ids: ["a"], renamed: { a: "c" } })), [
    'ids: "b" was removed',
    'renamed: "a: b" was removed or changed',
    'retired: "b" was removed',
  ]);
});

test("ledger files are validated", () => {
  const problems: { message: string }[] = [];
  assert.deepEqual(parseLedger('ids: ["no", "123"]\n', "ids.yaml", []).ids, ["no", "123"]);
  parseLedger("ids: [1]\nextra: true\n", "ids.yaml", problems as never);
  assert.deepEqual(messages(problems), ['Unknown field "extra"', '"ids" must be a list of ids']);
});
