// スプレッドシートの行を、公開する写真の一覧にする。
const REQUIRED_COLUMNS = ['file_id', 'title', 'description', 'publish'];

/**
 * @param {string[][]} values 1行目がヘッダーの表
 * @returns {{ photos: { fileId: string, title: string, description: string }[], warnings: string[] }}
 */
export function parseRows(values) {
	const header = (values[0] ?? []).map((name) => String(name).trim());
	const missing = REQUIRED_COLUMNS.filter((name) => !header.includes(name));
	if (missing.length > 0) {
		throw new Error(`シートの1行目に必要な列がありません: ${missing.join(', ')}`);
	}

	const errors = [];
	const warnings = [];
	const seen = new Map();
	const rows = [];

	values.slice(1).forEach((cells, index) => {
		const line = index + 2;
		const cell = (name) => String(cells[header.indexOf(name)] ?? '').trim();
		if (cell('publish').toUpperCase() !== 'TRUE') return;

		const fileId = cell('file_id');
		const title = cell('title');
		const description = cell('description');
		const author = cell('author');
		const orderText = cell('order');
		// 空欄は最後に回し、その中ではシートの行順を保つ(sort は安定ソート)。
		const order = orderText === '' ? Infinity : Number(orderText);

		for (const [name, value] of Object.entries({ file_id: fileId, title, description })) {
			if (value === '') errors.push(`${line}行目: ${name} が空です`);
		}
		if (Number.isNaN(order)) errors.push(`${line}行目: order が数値ではありません(${orderText})`);
		if (fileId !== '' && seen.has(fileId)) {
			errors.push(`${line}行目: file_id が${seen.get(fileId)}行目と重複しています`);
		}
		seen.set(fileId, line);
		if (author !== '' && `${title}\n${description}`.includes(author)) {
			warnings.push(`${line}行目: タイトルか概要に撮影者名が含まれています`);
		}
		rows.push({ order, photo: { fileId, title, description } });
	});

	if (errors.length > 0) throw new Error(`シートの内容を直してください。\n${errors.join('\n')}`);

	rows.sort((a, b) => (a.order === b.order ? 0 : a.order - b.order));
	return { photos: rows.map((row) => row.photo), warnings };
}
