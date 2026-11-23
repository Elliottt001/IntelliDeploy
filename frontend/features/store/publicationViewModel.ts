import type { components } from '@intellideploy/api-client';

export type Publication = components['schemas']['PublicationResponse'];

export type StoreCard = {
  id: string;
  contentRevision: string;
  name: string;
  summary: string;
  creator: string;
  previewUrl: string | null;
  availability: '可使用' | '暂不可用';
  updatedAt: string;
};

export const storeFigmaEvidence = {
  sourcePriority: ['kiwi-document', 'original-fig-zip', 'mobile-nodes'],
  originalFig: {
    present: true,
    sha256: '5951997a694f1da0a343029dfec889b81ea377e098eb94f0e4b9d61f589e949a',
    zipArchive: true,
  },
  detail: {
    frame: { id: '270:26597', width: 375, height: 812, x: 1189, y: 1411 },
    search: { id: '270:26623', width: 295, height: 36, x: 20.584259033203125, y: 0 },
    searchGlass: {
      nativeSupport: false,
      sourceSurfaceId: '270:26624',
      adaptation: '20% white fill, white stroke, and source drop-shadow; native GLASS optics remain unsupported',
    },
    carousel: { id: '270:26636', width: 336.16851806640625, height: 439.9969482421875, x: 0, y: 112 },
    foregroundGroup: { id: '270:26712', width: 271, height: 399, x: 32.58428955078125, y: 20.498291015625 },
    foregroundSurface: { id: '270:26713', width: 271, height: 399, x: 0, y: 0.501708984375 },
    backSurfaces: [
      { id: '270:26640', rotationDegrees: 10 },
      { id: '270:26675', rotationDegrees: 5 },
    ],
    bottomActions: { id: '270:26756', width: 336.16851806640625, height: 54, x: 0, y: 578.9969482421875 },
    noSymbolReason: 'carousel 270:26636 has no INSTANCE or SYMBOL descendants; its card surfaces are direct Kiwi nodes',
  },
  ranking: {
    frame: { id: '825:6804', width: 375, height: 812, x: 4051, y: 2102 },
    header: { id: '825:6983', width: 334, height: 38, x: 27, y: 47 },
    hero: { id: '845:3359', width: 305, height: 123, x: 35, y: 184 },
    list: { id: '845:3357', width: 322, height: 428, x: 28, y: 324 },
    listSurface: { id: '825:7026', width: 305, height: 400.4200439453125, x: 9, y: 27.579952239990234 },
    rowHeight: 55.813331604003906,
    noSymbolReason: 'ranking list 845:3357 has no INSTANCE or SYMBOL descendants; its surface and rows are direct Kiwi frames',
  },
} as const;

const publicationContentRevision = (item: Publication) =>
  JSON.stringify([
    item.updated_at,
    item.name,
    item.summary,
    item.creator,
    item.preview_url ?? null,
    item.available,
  ]);

export const toStoreCard = (item: Publication, previous?: StoreCard): StoreCard => {
  const contentRevision = publicationContentRevision(item);
  if (previous?.id === item.id && previous.contentRevision === contentRevision) return previous;
  const card = {
    id: item.id,
    name: item.name,
    summary: item.summary,
    creator: item.creator,
    previewUrl: item.preview_url ?? null,
    availability: item.available ? '可使用' as const : '暂不可用' as const,
    updatedAt: item.updated_at,
  } as StoreCard;
  // Keep the revision available to renderers without changing the serialized API model.
  Object.defineProperty(card, 'contentRevision', {value: contentRevision, enumerable: false});
  return card;
};

export const filterLoadedPublications = (items: Publication[], query: string) => {
  const needle = query.trim().toLocaleLowerCase();
  return needle
    ? items.filter((item) =>
        `${item.name} ${item.summary} ${item.creator}`
          .toLocaleLowerCase()
          .includes(needle),
      )
    : items;
};

export const sortByRecentUpdate = (items: Publication[]) =>
  [...items].sort((left, right) => {
    const leftTime = Date.parse(left.updated_at);
    const rightTime = Date.parse(right.updated_at);
    const leftValid = Number.isFinite(leftTime);
    const rightValid = Number.isFinite(rightTime);
    if (leftValid && rightValid && leftTime !== rightTime) return rightTime - leftTime;
    if (leftValid !== rightValid) return leftValid ? -1 : 1;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });

export function mergePublicationPages(
  current: Publication[],
  incoming: Publication[],
) {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()];
}

export type StoreFilter={query:string;feature:string|null;availability:'all'|'available'|'unavailable'};
export const storeFacets=(items:readonly Publication[])=>[...new Set(items.flatMap(item=>item.features.map(value=>value.trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
export const filterStorePublications=(items:readonly Publication[],filter:StoreFilter)=>items.filter(item=>
 (!filter.feature||item.features.some(value=>value.trim()===filter.feature))&&
 (filter.availability==='all'||item.available===(filter.availability==='available'))&&filterLoadedPublications([item],filter.query).length>0);
