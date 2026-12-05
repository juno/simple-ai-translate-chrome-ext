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
  // インライン要素 (<a>, <b> など) は <xN>…</xN> / <xN/> のプレースホルダーにして送り、訳文を受け取ったら元の要素のクローンで組み直す
  // ponytail: クローンなので JS で付けたイベントリスナーは失われる。壊れたタグはテキストのみにフォールバック
  const serialize = (el) => {
    const originals = [];
    const walk = (node) =>
      [...node.childNodes].map((n) => {
        if (n.nodeType === 3) return n.nodeValue;
        if (n.nodeType !== 1) return "";
        const id = originals.push(n); // 1始まり
        return !n.textContent.trim() || n.matches("script,style,noscript")
          ? `<x${id}/>`
          : `<x${id}>${walk(n)}</x${id}>`;
      }).join("");
    return { text: walk(el).replace(/\s+/g, " ").trim(), originals };
  };
  const build = (nodes, originals) =>
    nodes.map((n) => {
      if (n.text !== undefined) return document.createTextNode(n.text);
      const o = originals[n.id - 1];
      if (!o) return document.createTextNode("");
      if (!n.children) return o.cloneNode(true);
      const c = o.cloneNode(false);
      c.append(...build(n.children, originals));
      return c;
    });

  let queue = [], timer, failed = false;
  const total = { calls: 0, hit: 0, total: 0, inTok: 0, outTok: 0, cost: 0 };
  let box;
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
  };
  const flush = async () => {
    // 小さく分けて並列に投げる: 出力トークン数に比例する待ち時間を短くし、先頭の結果を早く出す
    const batch = queue.splice(0, 5);
    if (queue.length) timer = setTimeout(flush, 0);
    if (!batch.length) return;
    // 翻訳中の要素は薄く色を付ける
    const prevBg = batch.map((e) => e.style.backgroundColor);
    batch.forEach((e) => (e.style.backgroundColor = "rgba(255, 213, 79, .25)"));
    const ser = batch.map(serialize);
    let res;
    try {
      res = await chrome.runtime.sendMessage({ texts: ser.map((s) => s.text) });
    } finally {
      batch.forEach((e, i) => (e.style.backgroundColor = prevBg[i]));
    }
    if (res.error) {
      io.disconnect(); queue = [];
      if (failed) return; // 並列で飛ばしているので、alert は最初の1回だけ
      failed = true;
      console.error("[translate]", res.error); alert(res.error); return;
    }
    const st = res.stats;
    for (const k of ["calls", "hit", "total", "inTok", "outTok"]) total[k] += st[k];
    total.cost += st.cost;
    showStats();
    batch.forEach((el, i) => {
      el.title = el.innerText.trim(); // ホバーで原文
      const tree = cptParseMarked(res.translations[i]);
      // タグが崩れていたらタグを捨ててテキストだけ入れる (リンクは失われる)
      if (tree) el.replaceChildren(...build(tree, ser[i].originals));
      else el.textContent = res.translations[i].replace(/<\/?x\d+\/?>/g, "");
    });
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); }
    clearTimeout(timer);
    timer = setTimeout(flush, 100);
  }, { rootMargin: "400px 0px" });
  els.forEach((el) => io.observe(el));
})();
