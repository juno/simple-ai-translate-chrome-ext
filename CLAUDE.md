# web-translate-ext

- テスト: `node --test api.test.mjs`
- `content.js` は `executeScript` で注入される通常スクリプト。ESM は import できない。純粋ロジックは `inline.js` に置き、`globalThis` 経由で共有する (テストも同じ口から読む)
- `content.js` のDOM処理は自動テストがなく、検証は `node --check` と実機 (`chrome://extensions` で読み込み) のみ
- 構成とユーザー向けの説明は `README.md`
