const ids = ["provider", "plamoKey", "apiKey"];
const $ = (id) => document.getElementById(id);
chrome.storage.local.get(ids).then((s) => ids.forEach((id) => s[id] && ($(id).value = s[id])));
$("save").onclick = async () => {
  await chrome.storage.local.set(Object.fromEntries(ids.map((id) => [id, $(id).value.trim()])));
  $("msg").textContent = "保存した";
};
