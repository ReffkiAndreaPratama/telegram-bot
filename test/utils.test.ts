import assert from "node:assert/strict";
import test from "node:test";
import { rollDice } from "../src/utils/dice.ts";
import { formatDuration, parseDuration } from "../src/utils/duration.ts";
import { escapeHtml } from "../src/utils/format.ts";
import { calculate, formatNumber } from "../src/utils/math.ts";

test("calculate: operator dasar, kurung, pangkat, unary", () => {
  assert.equal(calculate("2 + 3 * (4 - 1)"), 11);
  assert.equal(calculate("2^10"), 1024);
  assert.equal(calculate("-5 + 2"), -3);
  assert.equal(calculate("10 % 3"), 1);
  assert.equal(calculate("1/4"), 0.25);
  assert.equal(formatNumber(0.30000000000000004), "0.3");
});

test("calculate: menolak input berbahaya", () => {
  assert.throws(() => calculate("alert(1)"));
  assert.throws(() => calculate("2/0"));
  assert.throws(() => calculate("(1+2"));
  assert.throws(() => calculate(""));
});

test("parseDuration: format yang didukung", () => {
  assert.equal(parseDuration("30s"), 30_000);
  assert.equal(parseDuration("10m"), 600_000);
  assert.equal(parseDuration("2h"), 7_200_000);
  assert.equal(parseDuration("1d"), 86_400_000);
  assert.equal(parseDuration("1h30m"), 5_400_000);
  assert.equal(parseDuration("45"), 2_700_000);
  assert.equal(parseDuration("bukan"), null);
  assert.equal(formatDuration(5_400_000), "1 jam 30 menit");
});

test("rollDice: batas dan format", () => {
  assert.equal(rollDice("2d6").rolls.length, 2);
  assert.equal(rollDice("d20").sides, 20);
  assert.equal(rollDice("").sides, 6);
  assert.throws(() => rollDice("0d6"));
  assert.throws(() => rollDice("2d1"));
});

test("escapeHtml: aman untuk parse_mode HTML", () => {
  assert.equal(escapeHtml("<b>&\"</b>"), "&lt;b&gt;&amp;&quot;&lt;/b&gt;".replace("&quot;", '"'));
  assert.equal(escapeHtml("<script>"), "&lt;script&gt;");
  assert.equal(escapeHtml("a & b"), "a &amp; b");
});
