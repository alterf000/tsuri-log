# 🎣 TsuriLog（つりログ）

撮った釣果写真から **場所（GPS）・撮影日時・天気・風・気圧・潮汐・海況** を自動記録できる、海釣り＆淡水釣り両対応の釣果ログ PWA です。  
すべてのデータと写真は端末内（IndexedDB）に保存されるため、サーバー不要・無料で使えて、秘密のポイントが外部に漏れる心配もありません。

---

## ✨ 主な機能

- **写真から自動記録**：カメラ撮影／アルバム選択に対応（EXIFからGPSと撮影日時を自動抽出、無ければ現在地GPSを取得）
- **気象・海況データ自動取得**：[Open-Meteo API](https://open-meteo.com/)（無料・APIキー不要）で天気・気温・湿度・降水量・風向/風速・気圧（3時間変化）・波高・海水温を取得
- **潮汐・月齢＆タイドグラフ**：月齢・潮名（大潮〜若潮）・24時間簡易タイドグラフをオフライン計算で表示
- **釣果マップ**：地理院地図／地理院航空写真／OpenStreetMap を切替表示（海＝青ピン、淡水＝緑ピン）
- **AI魚種判定（任意）**：設定タブに Gemini APIキーを入力すると、写真から魚種・海/淡水・推定サイズ・一言メモを自動入力
- **バックアップ＆書き出し**：写真込みの JSON バックアップ／復元、Excel・スプレッドシート用の CSV 書き出し

---

## 🚀 ローカルで動かす手順（カスタマイズ用）

Node.js（v20以上推奨）が必要です。

```bash
# 1. 依存パッケージをインストール
npm install

# 2. 開発サーバーを起動
npm run dev
```

起動後、ブラウザで表示された URL（例: `http://localhost:5173/tsuri-log/`）を開くと動作確認できます。

---

## 🛠 カスタマイズしやすいファイル一覧

| ファイル | 役割 |
|---|---|
| `src/App.tsx` | 画面全体の構成・一覧表示・統計サマリー・検索/フィルター |
| `src/components/CaptureForm.tsx` | 写真撮影・入力項目（魚種・サイズ・ルアー等を追加したいときはここ！） |
| `src/components/CatchDetailModal.tsx` | 釣果の詳細表示モーダル |
| `src/components/CatchMap.tsx` | 釣果マップ（Leaflet / 地理院地図・航空写真） |
| `src/components/TideGraph.tsx` | SVGタイドグラフ |
| `src/components/SettingsView.tsx` | バックアップ・AI設定・サンプルデータ |
| `src/lib/weather.ts` | 気象・海況データ取得（Open-Meteo）＆逆ジオコーディング |
| `src/lib/tide.ts` | 月齢・潮回り・タイドグラフの計算 |
| `src/lib/ai.ts` | Gemini API による魚種判定プロンプト・モデル設定 |
| `src/index.css` | 色・デザイン・レイアウト全体 |

---

## 📱 自分のスマホで使う（GitHub Pages に無料公開）

スマホのカメラと GPS を使うには **HTTPS** が必要です。GitHub Pages に公開すると無料で HTTPS 化でき、ホーム画面に追加してアプリのように使えます。

1. 自分の GitHub アカウントに `tsuri-log` という名前でパブリックリポジトリを作成（またはこのリポジトリを Fork）
   - ※ リポジトリ名を別名にする場合は `vite.config.ts` の `base` / `start_url` / `scope` の `/tsuri-log/` を新しいリポジトリ名に合わせて変更してください
2. `npm run build` でビルドし、`dist/` の中身を `gh-pages` ブランチに公開（GitHub CLI `gh` がある場合は `npm run deploy` で自動デプロイできます）
3. GitHub リポジトリの **Settings → Pages** で公開ブランチを `gh-pages`（`/ (root)`）に設定
4. 公開された `https://<あなたのID>.github.io/tsuri-log/` をスマホで開き、「ホーム画面に追加」するだけ！
