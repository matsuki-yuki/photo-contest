// 本物の写真が揃うまでの仮データを作る。画像はすべてここで描いた絵で、外部の素材は使わない。
import sharp from 'sharp';
import { convertImage, writeSiteData } from './lib/output.mjs';

const samples = [
	{ title: '朝焼けの稜線', scene: 'hills', size: [1800, 1200], colors: ['#2d3561', '#f2a07b', '#1c2440'] },
	{ title: '凪', scene: 'sea', size: [1800, 1200], colors: ['#9fc3cf', '#e9dcc6', '#2f6170'] },
	{ title: '雨上がりの路地', scene: 'lights', size: [1200, 1800], colors: ['#10202c', '#24404a', '#f0b15a'] },
	{ title: '終電のあと', scene: 'city', size: [1800, 1200], colors: ['#0d1330', '#4b3f6b', '#12132a'] },
	{ title: '若葉の谷', scene: 'hills', size: [1800, 1012], colors: ['#b9d8cf', '#eef0cf', '#24523b'] },
	{ title: '夏の水平線', scene: 'sea', size: [1200, 1800], colors: ['#2b83bd', '#cfe8ee', '#0f4d78'] },
	{ title: '窓の数だけ', scene: 'city', size: [1400, 1400], colors: ['#d98a66', '#f3cfa3', '#3b2a3c'] },
	{ title: '祭りの残り火', scene: 'lights', size: [1800, 1200], colors: ['#1d0d14', '#5a1c22', '#ff9a4a'] },
	{ title: '霧が晴れるまで、あと少しだけここにいたかった', scene: 'hills', size: [1200, 1600], colors: ['#8d9aa3', '#dfe3e2', '#36454c'] },
	{ title: '夕凪の帰り道', scene: 'sea', size: [1800, 1200], colors: ['#6b3d63', '#f5a66b', '#33254a'] },
	{ title: '冬の街', scene: 'city', size: [1200, 1800], colors: ['#8fa9bd', '#e3e8ea', '#2a3b4b'] },
	{ title: '水たまりの銀河', scene: 'lights', size: [1800, 1200], colors: ['#071a2b', '#123f52', '#8fe0d0'] },
];

const description =
	'これは仮の概要文です。同期スクリプトを実行すると、スプレッドシートに書いた概要に置き換わります。撮影した場所や時間帯、そのとき感じたことなどが、このくらいの長さで入る想定です。';

/** 実行のたびに同じ絵になるよう、種つきの乱数を使う。 */
function createRandom(seed) {
	let state = seed * 2654435761;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const scenes = {
	hills(w, h, dark, random) {
		const layers = [0, 1, 2, 3, 4].map((layer) => {
			const base = h * (0.48 + layer * 0.11);
			const [p1, p2, p3] = [random() * 6, random() * 6, random() * 6];
			let path = `M0 ${h}`;
			for (let x = 0; x <= w; x += 12) {
				const t = x / w;
				const y =
					base -
					h * 0.07 * Math.sin(t * 5 + p1) -
					h * 0.03 * Math.sin(t * 13 + p2) -
					h * 0.006 * Math.sin(t * 60 + p3);
				path += `L${x} ${y.toFixed(1)}`;
			}
			return `<path d="${path}L${w} ${h}Z" fill="${dark}" opacity="${0.22 + layer * 0.17}"/>`;
		});
		const sun = `<circle cx="${w * (0.3 + random() * 0.4)}" cy="${h * 0.36}" r="${Math.min(w, h) * 0.06}" fill="#fff" opacity=".75" filter="url(#soft)"/>`;
		return sun + layers.join('');
	},
	sea(w, h, dark, random) {
		const horizon = h * 0.55;
		const sunX = w * (0.35 + random() * 0.3);
		let out = `<circle cx="${sunX}" cy="${horizon - h * 0.12}" r="${Math.min(w, h) * 0.07}" fill="#fff" opacity=".8" filter="url(#soft)"/>`;
		out += `<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="${dark}" opacity=".8"/>`;
		for (let i = 0; i < 260; i++) {
			const depth = random() ** 1.6;
			const y = horizon + 4 + depth * (h - horizon);
			const length = (0.02 + depth * 0.1) * w * (0.5 + random());
			const spread = (random() - 0.5) * w * (0.15 + depth * 1.2);
			out += `<rect x="${sunX + spread - length / 2}" y="${y}" width="${length}" height="${2 + depth * 7}" rx="4" fill="#fff" opacity="${0.06 + random() * 0.16}"/>`;
		}
		return out;
	},
	city(w, h, dark, random) {
		let out = '';
		for (const [layer, opacity] of [0.4, 0.95].entries()) {
			for (let x = -20; x < w; ) {
				const width = w * (0.05 + random() * 0.08);
				const top = h * (0.35 + layer * 0.17 + random() * 0.25);
				out += `<rect x="${x}" y="${top}" width="${width + 1}" height="${h - top}" fill="${layer ? dark : '#1a1a2a'}" opacity="${opacity}"/>`;
				if (layer) {
					for (let wy = top + 24; wy < h - 20; wy += 34) {
						for (let wx = x + 14; wx < x + width - 20; wx += 26) {
							if (random() < 0.35) {
								out += `<rect x="${wx}" y="${wy}" width="12" height="17" fill="#ffdf9a" opacity="${0.4 + random() * 0.6}"/>`;
							}
						}
					}
				}
				x += width;
			}
		}
		return out;
	},
	lights(w, h, glow, random) {
		let out = '';
		for (let i = 0; i < 70; i++) {
			const r = Math.min(w, h) * (0.012 + random() ** 2 * 0.09);
			const fill = random() < 0.75 ? glow : '#ffffff';
			out += `<circle cx="${random() * w}" cy="${h * (0.15 + random() * 0.75)}" r="${r}" fill="${fill}" opacity="${0.1 + random() * 0.4}"/>`;
		}
		return out;
	},
};

async function draw({ scene, size: [w, h], colors: [top, bottom, accent] }, seed) {
	const skyEnd = scene === 'lights' ? 1 : 0.62;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
		<defs>
			<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="${skyEnd}" stop-color="${bottom}"/></linearGradient>
			<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
		</defs>
		<rect width="${w}" height="${h}" fill="url(#sky)"/>
		${scenes[scene](w, h, accent, createRandom(seed))}
	</svg>`;
	return sharp(Buffer.from(svg)).png().toBuffer();
}

const photos = [];
for (const [index, sample] of samples.entries()) {
	const image = await convertImage(await draw(sample, index + 1));
	photos.push({ fileId: `placeholder-${index + 1}`, title: sample.title, description, image });
}
await writeSiteData(photos);
console.log(`仮の写真を${photos.length}枚作りました。`);
