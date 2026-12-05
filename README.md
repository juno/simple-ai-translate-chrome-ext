# Claude Page Translate

アイコンをクリックするとページ全体を日本語に翻訳する Chrome 拡張 (Manifest V3)。

- プロバイダ: PLaMo (`plamo-3.1-prime`、デフォルト) / Claude (`claude-haiku-5-5`)
- 本文の葉ブロック (`p`, `li`, `h1`-`h6` など) だけを20件ずつバッチ翻訳 (並列4)
- `pre` / `code` は翻訳しない

## インストール

1. `chrome://extensions` を開き、デベロッパーモードを ON
2. 「パッケージ化されていない拡張機能を読み込む」でこのディレクトリを選択
3. 拡張の設定ページでプロバイダと API キーを保存

API キーは `chrome.storage.local` に保存される。

## 使い方

翻訳したいページで拡張アイコンをクリック。キー未設定なら設定ページが開く。

## テスト

```sh
node --test api.test.mjs
```

## 構成

| ファイル | 役割 |
| --- | --- |
| `manifest.json` | 拡張の定義 |
| `background.js` | アイコンクリック処理・API 呼び出し |
| `content.js` | ページ内テキストの抽出と置換 |
| `api.js` | リクエスト生成・レスポンス解析 |
| `options.html` / `options.js` | 設定ページ |

## 制限

インライン要素 (`<a>`, `<b>` など) はテキスト置換で消える。
