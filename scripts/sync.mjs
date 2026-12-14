// photo/ の写真と photos.csv を読み、
// public/photos/ に縮小画像、src/data/photos.json に一覧データを出力する。
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';

const INPUT_DIR = process.env.INPUT_DIR || 'photo';
const OUT_DIR = 'public/photos';
const DATA_FILE = 'src/data/photos.json';

// CSV を行の配列にする("..." で囲んだ中のカンマ・改行・"" に対応)
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function fail(message) {
  console.error(`エラー: ${message}`);
  process.exit(1);
}

// 1. CSV を読む
const csv = await readFile(`${INPUT_DIR}/photos.csv`, 'utf8')
  .catch(() => fail(`${INPUT_DIR}/photos.csv がありません`));
const [header, ...rows] = parseCsv(csv.replace(/^﻿/, ''));
const columns = (header ?? []).map((h) => h.trim());
for (const name of ['file', 'title', 'description', 'publish']) {
  if (!columns.includes(name)) fail(`photos.csv の1行目に ${name} 列がありません`);
}
const records = rows
  .map((r) => Object.fromEntries(columns.map((h, i) => [h, (r[i] ?? '').trim()])))
  .filter((r) => r.publish.toUpperCase() === 'TRUE');

// 2. 全行を先に確認する(途中で失敗してサイトが中途半端になるのを防ぐ)
// Mac のファイル名は濁点の持ち方が違うことがあるので、正規化して照合する
const files = new Map((await readdir(INPUT_DIR)).map((f) => [f.normalize('NFC'), f]));
for (const r of records) {
  if (!r.file || !r.title || !r.description) fail(`file / title / description が空の行があります: ${r.file || r.title}`);
  if (!files.has(r.file.normalize('NFC'))) fail(`写真がありません: ${INPUT_DIR}/${r.file}`);
}

// order 列の小さい順。空欄は後ろに、行の順で並ぶ
const order = (r) => (r.order ? Number(r.order) : Number.MAX_SAFE_INTEGER);
records.sort((a, b) => order(a) - order(b));

// 3. 縮小して保存(EXIF の位置情報などは出力されない)
await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(OUT_DIR, { recursive: true });
await mkdir('src/data', { recursive: true });

const photos = [];
for (const r of records) {
  const input = await readFile(`${INPUT_DIR}/${files.get(r.file.normalize('NFC'))}`);
  // 元のファイル名(撮影者名が入りうる)を公開しないよう、内容のハッシュを名前にする
  const id = createHash('sha256').update(input).digest('hex').slice(0, 10);
  if (photos.some((p) => p.id === id)) fail(`同じ写真が2回登録されています: ${r.file}`);

  const image = sharp(input).rotate(); // 向きを反映する
  const resize = (size) => image.clone().resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true });
  let large;
  try {
    await resize(1000).webp({ quality: 80 }).toFile(`${OUT_DIR}/${id}-thumb.webp`);
    large = await resize(1600).webp({ quality: 85 }).toFile(`${OUT_DIR}/${id}.webp`);
  } catch (e) {
    fail(`${r.file} を変換できません(HEIC は JPEG に書き出してください): ${e.message}`);
  }
  // author 列は匿名のため出力しない
  photos.push({ id, title: r.title, description: r.description, width: large.width, height: large.height });
  console.log(`ok  ${r.file} → ${r.title}`);
}

await writeFile(DATA_FILE, JSON.stringify(photos, null, 2));
console.log(`${photos.length} 枚を出力しました`);
