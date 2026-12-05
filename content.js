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
  const flush = async () => {
    const batch = queue.splice(0, 20);
    if (queue.length) timer = setTimeout(flush, 0);
    if (!batch.length) return;
    const res = await chrome.runtime.sendMessage({ texts: batch.map((e) => e.innerText.trim()) });
    if (res.error) { console.error("[translate]", res.error); io.disconnect(); queue = []; alert(res.error); return; }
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
