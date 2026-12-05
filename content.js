(async () => {
  if (window.__cpt) return; // 二重実行防止
  window.__cpt = true;

  // 子にブロック要素を持たない「葉」ブロックだけを対象にする
  const SEL = "p,li,h1,h2,h3,h4,h5,h6,td,th,dt,dd,blockquote,figcaption,summary";
  const els = [...document.querySelectorAll(SEL)].filter(
    (el) => !el.closest("pre,code,script,style,[contenteditable]") &&
      !el.querySelector(SEL) && el.innerText.trim().length > 1
  );

  const BATCH = 20;
  const jobs = [];
  for (let i = 0; i < els.length; i += BATCH) jobs.push(els.slice(i, i + BATCH));

  // ponytail: 並列数4固定・テキスト置換のみ (インライン <a>/<b> は消える)。必要ならプレースホルダー方式へ
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const batch = jobs[next++];
      const res = await chrome.runtime.sendMessage({ texts: batch.map((e) => e.innerText.trim()) });
      if (res.error) { console.error("[translate]", res.error); alert(res.error); next = jobs.length; return; }
      batch.forEach((el, i) => {
        el.title = el.innerText.trim(); // ホバーで原文
        el.textContent = res.translations[i];
      });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
})();
