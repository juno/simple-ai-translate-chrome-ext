import { buildRequest, parseResponse, buildPlamoRequest, parsePlamoResponse } from "./api.js";

chrome.action.onClicked.addListener((tab) =>
  chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] })
);

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  translate(msg.texts).then(
    (translations) => reply({ translations }),
    (e) => reply({ error: String(e.message || e) })
  );
  return true; // async reply
});

async function translate(texts) {
  const { provider = "plamo", apiKey, plamoKey } = await chrome.storage.local.get(["provider", "apiKey", "plamoKey"]);
  const plamo = provider === "plamo";
  const key = plamo ? plamoKey : apiKey;
  if (!key) {
    chrome.runtime.openOptionsPage();
    throw new Error("APIキーを設定してね");
  }
  const { url = "https://api.anthropic.com/v1/messages", headers, body } = plamo
    ? buildPlamoRequest(key, texts)
    : buildRequest(key, texts);
  const r = await fetch(url, { method: "POST", headers, body });
  if (r.status === 429) throw new Error(`レート制限 (Retry-After: ${r.headers.get("retry-after")}秒)`);
  if (!r.ok) throw new Error(`API ${r.status}: ${await r.text()}`);
  return (plamo ? parsePlamoResponse : parseResponse)(await r.json(), texts.length);
}
