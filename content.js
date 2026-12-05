(async () => {
  if (window.__cpt) return; // 二重実行防止
  window.__cpt = true;

  // 子にブロック要素を持たない「葉」ブロックだけを対象にする
  const SEL = "p,li,h1,h2,h3,h4,h5,h6,td,th,dt,dd,blockquote,figcaption,summary";
  const els = [...document.querySelectorAll(SEL)].filter(
    (el) => !el.closest("pre,code,script,style,[contenteditable]") &&
      !el.querySelector(SEL) && el.innerText.trim().length > 1
  );

  // ビューポート (+先読み400px) に入った要素だけをバッチ翻訳する
  // ponytail: テキスト置換のみ (インライン <a>/<b> は消える)。必要ならプレースホルダー方式へ
  let queue = [], timer;
  const total = { calls: 0, hit: 0, total: 0, inTok: 0, outTok: 0, cost: 0 };
  let box, boxTimer;
  const hideStats = () => box?.remove();
  const showStats = () => {
    hideStats();
    box = document.createElement("div");
    box.textContent =
      `API呼び出し: ${total.calls}回\nキャッシュ: ${total.hit}/${total.total}件ヒット\n` +
      `トークン: 入力${total.inTok} / 出力${total.outTok}\nコスト概算: 約${total.cost.toFixed(3)}円`;
    box.style.cssText = "all:initial;position:fixed;right:12px;bottom:12px;z-index:2147483647;" +
      "background:#222;color:#fff;font:12px/1.5 sans-serif;white-space:pre;padding:8px 12px;" +
      "border-radius:6px;opacity:.92;cursor:pointer;box-shadow:0 2px 8px #0006";
    box.onclick = hideStats; // クリックで即消す
    document.documentElement.append(box);
    clearTimeout(boxTimer);
    boxTimer = setTimeout(hideStats, 5000);
  };
  const flush = async () => {
    const batch = queue.splice(0, 20);
    if (queue.length) timer = setTimeout(flush, 0);
    if (!batch.length) return;
    const res = await chrome.runtime.sendMessage({ texts: batch.map((e) => e.innerText.trim()) });
    if (res.error) { console.error("[translate]", res.error); io.disconnect(); queue = []; alert(res.error); return; }
    const st = res.stats;
    for (const k of ["calls", "hit", "total", "inTok", "outTok"]) total[k] += st[k];
    total.cost += st.cost;
    showStats();
    batch.forEach((el, i) => {
      el.title = el.innerText.trim(); // ホバーで原文
      el.textContent = res.translations[i];
    });
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); }
    clearTimeout(timer);
    timer = setTimeout(flush, 100);
  }, { rootMargin: "400px 0px" });
  els.forEach((el) => io.observe(el));
})();
