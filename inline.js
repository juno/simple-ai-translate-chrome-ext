// "a <x1>b</x1> <x2/>" → [{text}, {id, children}, {id, children: null}]。タグの対応が崩れていたら null。
// content.js から classic script として注入されるため、グローバルに公開する (テストも同じ口から読む)
globalThis.cptParseMarked = (s) => {
  const root = [];
  const stack = [{ children: root }];
  let last = 0;
  for (const m of s.matchAll(/<(\/?)x(\d+)(\/?)>/g)) {
    if (m.index > last) stack.at(-1).children.push({ text: s.slice(last, m.index) });
    last = m.index + m[0].length;
    const [, close, id, selfClose] = m;
    if (selfClose) stack.at(-1).children.push({ id: +id, children: null });
    else if (close) {
      if (stack.length < 2 || stack.at(-1).id !== +id) return null;
      stack.pop();
    } else {
      const node = { id: +id, children: [] };
      stack.at(-1).children.push(node);
      stack.push(node);
    }
  }
  if (stack.length > 1) return null;
  if (last < s.length) root.push({ text: s.slice(last) });
  return root;
};
