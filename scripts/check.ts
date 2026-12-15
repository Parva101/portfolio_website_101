// Checks for the career trace. Run with `npm run check` (Node 24 strips the
// types). Every assertion here guards a fact the site states or a behaviour a
// visitor relies on.

import assert from "node:assert/strict";
import { moreProjects, projects } from "../src/content.ts";
import {
  EVENTS,
  SCORES,
  SPANS,
  TODAY,
  childrenOf,
  filterSpans,
  joinDeadline,
  monthLabel,
  spanById,
  stepTurns,
  timeAt,
  usesOf,
} from "../src/trace.ts";

let passed = 0;
const test = (name: string, fn: () => void) => {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
};

const ids = (spans: { id: string }[]) => spans.map((s) => s.id);

test("every project appears exactly once", () => {
  for (const p of [...projects, ...moreProjects]) {
    const hits = SPANS.filter((s) => s.project === p.id);
    assert.equal(hits.length, 1, `${p.id} appears ${hits.length} times`);
  }
});

test("children sit inside their parents", () => {
  for (const s of SPANS) {
    if (!s.parent) continue;
    const parent = spanById(s.parent);
    assert.ok(parent, `${s.id} has a missing parent ${s.parent}`);
    assert.ok(s.from >= parent.from, `${s.id} starts before ${parent.id}`);
    if (parent.status !== "running") assert.ok(s.to <= parent.to, `${s.id} ends after ${parent.id}`);
    assert.equal(s.depth, parent.depth + 1, `${s.id} depth`);
  }
});

test("spans are valid and ordered depth first", () => {
  assert.equal(SPANS[0].id, "root");
  assert.equal(SPANS[0].from, 0);
  for (const s of SPANS) assert.ok(s.to > s.from, `${s.id} has no length`);
  for (const s of SPANS) {
    const kids = childrenOf(s.id);
    for (let i = 1; i < kids.length; i++) assert.ok(kids[i].from >= kids[i - 1].from, `${s.id} children out of order`);
  }
  assert.equal(new Set(ids(SPANS)).size, SPANS.length, "span ids are unique");
});

test("month labels", () => {
  assert.equal(monthLabel(0), "Apr 2021");
  assert.equal(monthLabel(52), "Aug 2025");
});

test("year-only work shows only the year", () => {
  for (const id of ["solara", "intellihire", "zoomsync", "hotel"]) {
    assert.equal(SPANS.find((s) => s.project === id)?.when, "2025", id);
  }
  assert.equal(SPANS.find((s) => s.project === "swincxr")?.when, "Fall 2025");
});

test("scroll maps to time, clamped and monotone", () => {
  assert.equal(timeAt(0), 0);
  assert.equal(timeAt(1), TODAY);
  assert.equal(timeAt(-1), 0);
  assert.equal(timeAt(2), TODAY);
  let last = -Infinity;
  for (let i = 0; i <= 200; i++) {
    const t = timeAt(i / 200);
    assert.ok(t >= last, `timeAt dips at ${i / 200}`);
    last = t;
  }
});

test("filters keep matches and their ancestors", () => {
  const voice = ids(filterSpans(SPANS, "Voice", null));
  for (const id of ["mia", "softqube", "root"]) assert.ok(voice.includes(id), `Voice keeps ${id}`);
  assert.ok(!voice.includes("swincxr"), "Voice drops SwinCXR");
  assert.deepEqual(ids(filterSpans(SPANS, "All", "Solidity")), ["root", "asu", "fall26", "skychain"]);
  assert.deepEqual(filterSpans(SPANS, "Healthcare", "Solidity"), []);
  assert.equal(filterSpans(SPANS, "All", null).length, SPANS.length);
});

test("tool usage counts spans", () => {
  assert.ok(usesOf("LiveKit").length >= 5);
  for (const id of usesOf("LiveKit")) assert.ok(spanById(id), `${id} is a span`);
});

test("session turns follow the agent's state", () => {
  let turns = stepTurns([], "listening", 0);
  assert.equal(turns.length, 1);
  assert.deepEqual(turns[0], { kind: "listening", start: 0, end: null });
  turns = stepTurns(turns, "thinking", 1200);
  assert.equal(turns.length, 2);
  assert.equal(turns[0].end, 1200);
  assert.equal(turns[1].kind, "thinking");
  assert.equal(stepTurns(turns, "thinking", 1300), turns);
  assert.equal(stepTurns(turns, "initializing", 1400).at(-1)?.end, 1400);
});

test("an agent that never joins times out after 20 seconds", () => {
  assert.equal(joinDeadline(0, 19_000, false), "waiting");
  assert.equal(joinDeadline(0, 20_001, false), "timeout");
  assert.equal(joinDeadline(0, 60_000, true), "joined");
});

test("nothing private is published", () => {
  const text = JSON.stringify([SPANS, EVENTS, SCORES]);
  assert.doesNotMatch(text, /Mayo|certif|\(\d{3}\)|\d{3}-\d{3}-\d{4}/i);
});

console.log(`all checks passed (${passed})`);
