import type { components } from '@intellideploy/api-client';
export type Publication = components['schemas']['PublicationResponse'];
export type CommunityCardCopy = {author:string|null;time:string|null;body:string|null;title?:string|null;tags?:readonly string[]};
export const unavailablePostCopy:CommunityCardCopy={author:null,time:null,body:null};
export const toPublicationDetailCard = (item: Publication) => ({
 id: item.id, title: item.name, summary: item.summary.trim() || '查看应用介绍', creator: item.creator,
 previewUrl: item.preview_url ?? null, availability: item.available ? '可使用' as const : '暂不可用' as const,
});
export type DiscoveryCardModel = ReturnType<typeof toPublicationDetailCard>;
export const selectFeaturedPublication = (items: readonly Publication[]) => items.find(item => item.available) ?? items[0];

export const toPostCopy=(post:components['schemas']['CommunityPostResponse']):CommunityCardCopy=>({author:post.author,time:post.created_at.slice(0,10),body:post.body,title:post.title,tags:post.tags});
