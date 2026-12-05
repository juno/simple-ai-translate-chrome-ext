import test from "node:test";
import assert from "node:assert/strict";
import { buildRequest, parseResponse, buildPlamoRequest, parsePlamoResponse, lookupCache, updateCache, usageOf, costJPY } from "./api.js";

test("buildPlamoRequest: chat completions, Bearer auth, explicit max_tokens", () => {
  const { url, headers, body } = buildPlamoRequest("pk-test", ["Hello", "World"]);
  assert.equal(url, "https://api.platform.preferredai.jp/v1/chat/completions");
  assert.equal(headers.authorization, "Bearer pk-test");
  const b = JSON.parse(body);
  assert.equal(b.model, "plamo-3.1-prime");
  assert.ok(b.max_tokens > 0 && b.max_tokens < 20480);
  assert.equal(b.messages[0].role, "system");
  assert.equal(b.messages[1].content, '["Hello","World"]');
});

const plamo = (content, finish = "stop") => ({ choices: [{ finish_reason: finish, message: { role: "assistant", content } }] });

test("parsePlamoResponse: plain JSON array", () => {
  assert.deepEqual(parsePlamoResponse(plamo('["a","b"]'), 2), ["a", "b"]);
});

test("parsePlamoResponse: tolerates ```json fences and surrounding text", () => {
  assert.deepEqual(parsePlamoResponse(plamo('訳です:\n```json\n["a","b"]\n```'), 2), ["a", "b"]);
});

test("parsePlamoResponse: throws on length / count mismatch / non-array", () => {
  assert.throws(() => parsePlamoResponse(plamo('["a"', "length"), 1), /length/);
  assert.throws(() => parsePlamoResponse(plamo('["a"]'), 2), /count/);
  assert.throws(() => parsePlamoResponse(plamo("ごめんなさい"), 1), /JSON/);
});

test("buildRequest: Haiku 5.5, headers, texts embedded as JSON", () => {
  const { headers, body } = buildRequest("sk-test", ["Hello", "World"]);
  assert.equal(headers["x-api-key"], "sk-test");
  assert.equal(headers["anthropic-version"], "2023-06-01");
  assert.equal(headers["anthropic-dangerous-direct-browser-access"], "true");
  const b = JSON.parse(body);
  assert.equal(b.model, "claude-haiku-5-5");
  assert.equal(b.output_config.effort, "low");
  assert.equal(b.output_config.format.type, "json_schema");
  assert.match(b.messages[0].content, /\["Hello","World"\]/);
});

test("parseResponse: returns translations when count matches", () => {
  const res = { stop_reason: "end_turn", content: [{ type: "text", text: '{"translations":["こんにちは","世界"]}' }] };
  assert.deepEqual(parseResponse(res, 2), ["こんにちは", "世界"]);
});

test("parseResponse: throws on count mismatch", () => {
  const res = { stop_reason: "end_turn", content: [{ type: "text", text: '{"translations":["a"]}' }] };
  assert.throws(() => parseResponse(res, 2), /count/);
});

test("parseResponse: throws on refusal / max_tokens", () => {
  assert.throws(() => parseResponse({ stop_reason: "refusal", content: [] }, 1), /refusal/);
  assert.throws(() => parseResponse({ stop_reason: "max_tokens", content: [] }, 1), /max_tokens/);
});

test("lookupCache: hits keep order, misses are listed by index, provider is part of the key", () => {
  const cache = updateCache({}, "plamo", ["a"], ["あ"]);
  const r = lookupCache(cache, "plamo", ["a", "b", "a"]);
  assert.deepEqual(r.translations, ["あ", undefined, "あ"]);
  assert.deepEqual(r.missing, [1]);
  assert.deepEqual(lookupCache(cache, "claude", ["a"]).missing, [0]);
});

test("updateCache: does not mutate input, drops oldest beyond max", () => {
  const c0 = updateCache({}, "p", ["a", "b"], ["A", "B"], 3);
  const c1 = updateCache(c0, "p", ["c", "d"], ["C", "D"], 3);
  assert.equal(Object.keys(c0).length, 2);
  assert.deepEqual(lookupCache(c1, "p", ["a", "b", "c", "d"]).missing, [0]);
  assert.deepEqual(lookupCache(c1, "p", ["b", "c", "d"]).translations, ["B", "C", "D"]);
});

test("usageOf: claude and plamo usage shapes, missing usage is zero", () => {
  assert.deepEqual(usageOf("claude", { usage: { input_tokens: 10, output_tokens: 5 } }), { inTok: 10, outTok: 5 });
  assert.deepEqual(usageOf("plamo", { usage: { prompt_tokens: 7, completion_tokens: 3 } }), { inTok: 7, outTok: 3 });
  assert.deepEqual(usageOf("plamo", {}), { inTok: 0, outTok: 0 });
});

test("costJPY: haiku 5.5 $0.10/$0.50 per MTok at 150円/$, plamo standard 60/250円 per MTok", () => {
  assert.ok(Math.abs(costJPY("claude", 1_000_000, 1_000_000) - 90) < 1e-9);
  assert.ok(Math.abs(costJPY("plamo", 1_000_000, 1_000_000) - 310) < 1e-9);
});

import "./inline.js";
const parseMarked = globalThis.cptParseMarked;

test("parseMarked: text, nested tags and self-closing tags become a tree", () => {
  assert.deepEqual(parseMarked("a <x1>b <x2>c</x2></x1> d <x3/>"), [
    { text: "a " },
    { id: 1, children: [{ text: "b " }, { id: 2, children: [{ text: "c" }] }] },
    { text: " d " },
    { id: 3, children: null },
  ]);
  assert.deepEqual(parseMarked("plain"), [{ text: "plain" }]);
});

test("parseMarked: mismatched or unclosed tags return null", () => {
  for (const bad of ["<x1>a", "<x1>a</x2>", "a</x1>", "<x1><x2>a</x1></x2>"]) assert.equal(parseMarked(bad), null, bad);
});

test("system prompts tell the model to keep placeholder tags", () => {
  assert.match(JSON.parse(buildRequest("k", ["a"]).body).system, /<x1>/);
  assert.match(JSON.parse(buildPlamoRequest("k", ["a"]).body).messages[0].content, /<x1>/);
});
