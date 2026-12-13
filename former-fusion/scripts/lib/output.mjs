// 画像の変換と、サイトが読むファイル(public/photos, src/data/photos.json)の書き出し。
// 同期スクリプトと仮データ生成スクリプトの両方から使う。
import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const imageDir = fileURLToPath(new URL('public/photos/', root));
const dataFile = fileURLToPath(new URL('src/data/photos.json', root));

const THUMB_WIDTH = 400;
const LARGE_WIDTH = 1600;

/** URL に Drive のファイル ID を出さないための、並べ替えても変わらない ID。 */
export function toPublicId(fileId) {
	return createHash('sha256').update(fileId).digest('hex').slice(0, 10);
}

/**
 * 元画像を一覧用・詳細用の WebP にする。
 * sharp は既定でメタデータを書き出さないため、EXIF(GPS など)はここで消える。
 * 向きの情報も消えるので、先に autoOrient で画素へ反映しておく。
 */
export async function convertImage(input) {
	const resize = (width, quality) =>
		sharp(input)
			.autoOrient()
			.resize({ width, withoutEnlargement: true })
			.webp({ quality })
			.toBuffer({ resolveWithObject: true });

	const [thumb, large] = await Promise.all([resize(THUMB_WIDTH, 78), resize(LARGE_WIDTH, 84)]);
	return {
		thumb: thumb.data,
		large: large.data,
		width: large.info.width,
		height: large.info.height,
	};
}

/**
 * 全件の変換が終わってから呼ぶ。前回の画像は消すので、非公開にした写真は残らない。
 * @param {{ fileId: string, title: string, description: string, image: Awaited<ReturnType<typeof convertImage>> }[]} photos
 */
export async function writeSiteData(photos) {
	await rm(imageDir, { recursive: true, force: true });
	await mkdir(imageDir, { recursive: true });
	await mkdir(new URL('src/data/', root), { recursive: true });

	const entries = [];
	for (const { fileId, title, description, image } of photos) {
		const id = toPublicId(fileId);
		await writeFile(`${imageDir}${id}-thumb.webp`, image.thumb);
		await writeFile(`${imageDir}${id}-large.webp`, image.large);
		entries.push({ id, title, description, width: image.width, height: image.height });
	}
	await writeFile(dataFile, `${JSON.stringify(entries, null, '\t')}\n`);
}
