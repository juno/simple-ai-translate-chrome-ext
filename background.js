import { buildRequest, parseResponse, buildPlamoRequest, parsePlamoResponse, lookupCache, updateCache, usageOf, costJPY } from "./api.js";

chrome.action.onClicked.addListener((tab) =>
  chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["inline.js", "content.js"] })
);

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  translate(msg.texts).then(
    (result) => reply(result),
    (e) => reply({ error: String(e.message || e) })
  );
  return true; // async reply
});

async function translate(texts) {
  const { provider = "plamo", apiKey, plamoKey } = await chrome.storage.local.get(["provider", "apiKey", "plamoKey"]);
  const plamo = provider === "plamo";
  const key = plamo ? plamoKey : apiKey;
  const { cache = {} } = await chrome.storage.local.get("cache");
  const hit = lookupCache(cache, provider, texts);
  const stats = { calls: 0, hit: texts.length - hit.missing.length, total: texts.length, inTok: 0, outTok: 0, cost: 0 };
  if (!hit.missing.length) return { translations: hit.translations, stats };
  if (!key) {
    chrome.runtime.openOptionsPage();
    throw new Error("APIキーを設定してね");
  }
  const todo = hit.missing.map((i) => texts[i]);
  const { url = "https://api.anthropic.com/v1/messages", headers, body } = plamo
    ? buildPlamoRequest(key, todo)
    : buildRequest(key, todo);
  const r = await fetch(url, { method: "POST", headers, body });
  if (r.status === 429) throw new Error(`レート制限 (Retry-After: ${r.headers.get("retry-after")}秒)`);
  if (!r.ok) throw new Error(`API ${r.status}: ${await r.text()}`);
  const json = await r.json();
  const fresh = (plamo ? parsePlamoResponse : parseResponse)(json, todo.length);
  const { inTok, outTok } = usageOf(provider, json);
  Object.assign(stats, { calls: 1, inTok, outTok, cost: costJPY(provider, inTok, outTok) });
  // ponytail: read-modify-write なので同時リクエストで一部の保存が競合して失われうる (キャッシュなので許容)
  await chrome.storage.local.set({ cache: updateCache(cache, provider, todo, fresh) });
  hit.missing.forEach((i, j) => (hit.translations[i] = fresh[j]));
  return { translations: hit.translations, stats };
}
