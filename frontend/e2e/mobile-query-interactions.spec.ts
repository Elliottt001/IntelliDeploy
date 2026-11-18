import {expect,test} from '@playwright/test';
import {visualStorePublications} from './mobileVisualFixtures';
test('store features and availability change results and clear restores them',async({page})=>{
 const items=visualStorePublications.slice(0,2).map((p,index)=>({...p,features:[index===0?'知识库':'效率'],available:index===0}));
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items,next_cursor:null}}));
 await page.goto('/store');await page.getByTestId('store-category-open').click();
 await page.getByRole('button',{name:'知识库',exact:true}).click();await page.getByRole('button',{name:'关闭筛选面板'}).click();
 await expect(page.getByTestId(`store-carousel-card-${items[0].id}`)).toHaveCount(1);
 await expect(page.getByTestId(`store-carousel-card-${items[1].id}`)).toHaveCount(0);
 await page.getByTestId('store-filter-open').click();await page.getByRole('button',{name:'暂不可用',exact:true}).click();
 await expect(page.getByText('已加载的应用中没有匹配项')).toBeVisible();
 await page.getByRole('button',{name:'清空筛选',exact:true}).first().click();
 await expect(page.getByTestId(`store-carousel-card-${items[1].id}`)).toHaveCount(1);
});
test('community search queries real posts and latest entry is truthful',async({page})=>{
 const post={id:'post-1',author:'真实作者',title:'真实标题',body:'真实正文',tags:[],created_at:'2026-11-18T00:00:00Z'};
 const urls:string[]=[];
 await page.route('**/api/community/posts**',r=>{urls.push(r.request().url());return r.fulfill({json:{items:[post],next_cursor:null}});});
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
 await page.goto('/community');await page.getByTestId('community-control-search').click();
 await page.getByTestId('community-search-input').fill('真实');await page.getByRole('button',{name:'搜索公开帖子',exact:true}).click();
 await expect.poll(()=>urls.some(url=>new URL(url).searchParams.get('q')==='真实')).toBe(true);
 await expect(page.getByTestId('community-post-post-1')).toBeVisible();
 await page.getByRole('button',{name:'清空搜索'}).click();await page.getByTestId('community-control-top').click();
 await expect(page.getByText('最新十条 · 按发布时间排列，非热度排名')).toBeVisible();
});
