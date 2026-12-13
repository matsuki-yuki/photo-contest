export interface Photo {
	id: string;
	title: string;
	description: string;
	/** 詳細用画像の大きさ */
	width: number;
	height: number;
}

// photos.json は Git に入れていないため、まだ無い場合は空の一覧として扱う。
const files = import.meta.glob<Photo[]>('../data/photos.json', { eager: true, import: 'default' });

export const photos: Photo[] = Object.values(files)[0] ?? [];

export const thumbSrc = (photo: Photo) => `/photos/${photo.id}-thumb.webp`;
export const largeSrc = (photo: Photo) => `/photos/${photo.id}-large.webp`;
export const photoHref = (photo: Photo) => `/photos/${photo.id}/`;
