# 写真コンテスト閲覧サイト

設計は [docs/design.md](../docs/design.md) を参照。

## はじめに

```sh
npm install
npm run placeholder   # 仮の写真12枚を作る
npm run dev           # http://localhost:4321
```

写真とメタ情報は Git に入れていないので、クローンした直後は `npm run placeholder` か `npm run sync` を実行する。

コンテスト名と投票フォームの URL は `src/config.ts` に書く。

## 本物の写真を取り込む

初回の準備:

1. Google Cloud で Sheets API と Drive API を有効にし、サービスアカウントの鍵(JSON)を作る
2. 鍵を `service-account.json` としてこのフォルダに置く
3. 写真のフォルダとスプレッドシートを、サービスアカウントのメールアドレスに閲覧者として共有する
4. `.env.example` を `.env` にコピーし、`SHEET_ID` を書く

```sh
npm run sync
```

- 仮の写真や前回の写真は、今回の内容で丸ごと置き換わる
- 途中で失敗した場合、サイトのデータは変わらない
- `order` を書いた行が先に並び、空欄の行はそのあとにシートの行順で続く
- HEIC 形式(iPhone の既定)は読み込めない。JPEG か PNG で Drive に置く

## 公開

```sh
npm run build
npx wrangler pages deploy dist
```

## テスト

```sh
npm test
```
