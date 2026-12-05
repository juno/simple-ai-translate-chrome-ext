# Simple AI Translate

アイコンをクリックするとページ全体を日本語に翻訳する Chrome 拡張 (Manifest V3)。

[PLaMo翻訳のブラウザ拡張](https://translate.preferredai.jp/browser-extension/) の挙動を再現した非公式の実装。Preferred Networks とは関係ない。

- プロバイダ: PLaMo (`plamo-3.1-prime`、デフォルト) / Claude (`claude-haiku-5-5`)
- 本文の葉ブロック (`p`, `li`, `h1`-`h6` など) のうち、ビューポート (上下400px先読み) に入ったものだけを最大5件ずつのバッチに分けて並列翻訳
- 翻訳結果を `chrome.storage.local` にキャッシュ (最大2000件、古いものから破棄)。リロード後や別ページの同一文言はAPIを呼ばない
- `pre` / `code` は翻訳しない

- 翻訳のたびに右下へ統計オーバーレイを表示 (自動では消えない。クリックで消える): API呼び出し回数 / キャッシュヒット数 / トークン数 / コスト概算 (円)。ページを開いてからの累計

## デモ

https://github.com/user-attachments/assets/aa357ebc-2115-4115-a7fe-dd8f7155881a

## インストール

1. `chrome://extensions` を開き、デベロッパーモードを ON
2. 「パッケージ化されていない拡張機能を読み込む」でこのディレクトリを選択
3. 拡張の設定ページでプロバイダと API キーを保存

API キーと翻訳キャッシュは `chrome.storage.local` に保存される。

## 使い方

翻訳したいページで拡張アイコンをクリック、または `Option + T` (Windows/Linux は `Alt + T`)。キーは `chrome://extensions/shortcuts` で変更できる。キー未設定なら設定ページが開く。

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
| `inline.js` | プレースホルダータグ (`<x1>…</x1>`) の解析 |
| `api.js` | リクエスト生成・レスポンス解析 |
| `options.html` / `options.js` | 設定ページ |

## 制限

- インライン要素 (`<a>`, `<b>` など) は `<x1>…</x1>` のプレースホルダーで翻訳に通して復元する。モデルがタグを崩すとテキストのみになり、リンクは失われる。復元は要素のクローンなので、JS で付けたイベントリスナーは失われる。
- 動的に追加された要素は翻訳されない。
- コスト概算の単価は `api.js` の `PRICE` に固定 (PLaMo Standard: 入力60円/出力250円 per 1M tokens、Claude Haiku 5.5: $0.10/$0.50 を150円/$で換算)。料金改定や為替は追従しない。
- キャッシュの削除 UI はない。消すなら拡張のストレージを直接クリアする。

## ライセンス

[MIT](LICENSE)
