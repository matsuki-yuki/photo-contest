export interface Photo {
  id: string;
  title: string;
  description: string;
  width: number;
  height: number;
}

// sync 前は photos.json がないので、glob で「なければ空」にする
const modules = import.meta.glob<Photo[]>('../data/photos.json', { eager: true, import: 'default' });
export const photos: Photo[] = Object.values(modules)[0] ?? [];
