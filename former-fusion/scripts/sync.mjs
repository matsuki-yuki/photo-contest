// スプレッドシートと Drive から、サイトのデータを作る。使い方は README.md を参照。
import { GoogleAuth } from 'google-auth-library';
import { convertImage, writeSiteData } from './lib/output.mjs';
import { parseRows } from './lib/rows.mjs';

async function main() {
	const { SHEET_ID, SHEET_RANGE = 'A:Z', GOOGLE_APPLICATION_CREDENTIALS } = process.env;
	if (!SHEET_ID || !GOOGLE_APPLICATION_CREDENTIALS) {
		throw new Error('.env に SHEET_ID と GOOGLE_APPLICATION_CREDENTIALS を設定してください。');
	}

	const auth = new GoogleAuth({
		scopes: [
			'https://www.googleapis.com/auth/spreadsheets.readonly',
			'https://www.googleapis.com/auth/drive.readonly',
		],
	});
	const client = await auth.getClient();

	const sheet = await client.request({
		url: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(SHEET_ID)}/values/${encodeURIComponent(SHEET_RANGE)}`,
	});
	const { photos, warnings } = parseRows(sheet.data.values ?? []);
	if (photos.length === 0) throw new Error('publish が TRUE の行がありません。');

	const converted = [];
	for (const [index, photo] of photos.entries()) {
		console.log(`[${index + 1}/${photos.length}] ${photo.title}`);
		try {
			const file = await client.request({
				url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(photo.fileId)}`,
				params: { alt: 'media', supportsAllDrives: true },
				responseType: 'arraybuffer',
			});
			converted.push({ ...photo, image: await convertImage(Buffer.from(file.data)) });
		} catch (cause) {
			throw new Error(
				`「${photo.title}」を取り込めませんでした。サービスアカウントへの共有と、画像形式(HEIC は非対応。JPEG か PNG にする)を確認してください。\n${cause.message}`,
				{ cause },
			);
		}
	}

	await writeSiteData(converted);
	console.log(`${converted.length}枚を同期しました。`);
	for (const warning of warnings) console.warn(`注意: ${warning}`);
}

main().catch((error) => {
	console.error(`同期を中止しました(サイトのデータは変更していません)。\n${error.message}`);
	process.exitCode = 1;
});
