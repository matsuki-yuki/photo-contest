import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { convertImage } from './lib/output.mjs';
import { parseRows } from './lib/rows.mjs';

const header = ['file_id', 'title', 'description', 'author', 'order', 'publish'];

test('publish が TRUE の行だけを残し、撮影者は含めない', () => {
	const { photos } = parseRows([
		header,
		['a', '海', '概要', '山田', '', 'TRUE'],
		['b', '山', '概要', '佐藤', '', 'FALSE'],
		['c', '空', '概要', '鈴木', ''],
	]);
	assert.deepEqual(photos, [{ fileId: 'a', title: '海', description: '概要' }]);
});

test('order 順に並べ、空欄はそのあとに行順で続ける', () => {
	const row = (id, order) => [id, id, '概要', '', order, 'TRUE'];
	const { photos } = parseRows([header, row('a', ''), row('b', '10'), row('c', ''), row('d', '2')]);
	assert.deepEqual(photos.map((photo) => photo.fileId), ['d', 'b', 'a', 'c']);
});

test('不備のある行は行番号つきで知らせる', () => {
	const values = [header, ['a', '', '概要', '', 'x', 'TRUE'], ['a', '題', '概要', '', '', 'TRUE']];
	assert.throws(() => parseRows(values), /2行目: title[\s\S]*2行目: order[\s\S]*3行目: file_id が2行目と重複/);
	assert.throws(() => parseRows([['file_id', 'title']]), /description, publish/);
});

test('概要に撮影者名があれば警告する', () => {
	const { warnings } = parseRows([header, ['a', '海', '山田が撮影', '山田', '', 'TRUE']]);
	assert.equal(warnings.length, 1);
});

test('向きを反映して縮小し、EXIF を消す', async () => {
	const input = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#888' } })
		.withExif({ IFD0: { Artist: 'Yamada' }, IFD3: { GPSLatitudeRef: 'N' } })
		.withMetadata({ orientation: 6 })
		.jpeg()
		.toBuffer();
	assert.ok((await sharp(input).metadata()).exif);

	const result = await convertImage(input);
	assert.deepEqual([result.width, result.height], [1600, 2400]);
	for (const [buffer, width] of [[result.thumb, 400], [result.large, 1600]]) {
		const meta = await sharp(buffer).metadata();
		assert.equal(meta.format, 'webp');
		assert.equal(meta.width, width);
		assert.equal(meta.exif, undefined);
	}
});
