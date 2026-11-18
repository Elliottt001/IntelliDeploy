import {expect,test} from '@playwright/test';
import {visualStorePublications} from './mobileVisualFixtures';
test('community and ranking share only public URLs and browser cancellation is silent',async({page})=>{
 await page.addInitScript(()=>{(window as unknown as {shared:unknown[]}).shared=[];Object.defineProperty(navigator,'share',{configurable:true,value:async(payload:unknown)=>{(window as unknown as {shared:unknown[]}).shared.push(payload);throw new DOMException('cancel','AbortError');}});});
 await page.route('**/api/community/posts**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:visualStorePublications,next_cursor:null}}));
 await page.goto('/community');await page.getByRole('button',{name:'分享广场公开入口'}).click();
 const first=await page.evaluate(()=>(window as unknown as {shared:{url:string}[]}).shared[0]);expect(first.url).toBe('http://127.0.0.1:8086/community');
 await expect(page.getByRole('alert')).toHaveCount(0);
 await page.goto('/store/ranking');await page.getByRole('button',{name:'分享公开应用更新列表'}).click();
 const second=await page.evaluate(()=>(window as unknown as {shared:{url:string}[]}).shared[0]);expect(second.url).toBe('http://127.0.0.1:8086/store/ranking');
});
test('unsupported browser provides a public link rather than fake success',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
 await page.route('**/api/community/posts**',r=>r.fulfill({json:{items:[],next_cursor:null}}));await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
 await page.goto('/community');await page.getByRole('button',{name:'分享广场公开入口'}).click();await expect(page.getByText(/当前浏览器不支持系统分享，可复制公开链接/)).toBeVisible();
});
test('library shares a selected public publication without sharing favorite details',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('token','fixture');(window as unknown as {shared:unknown[]}).shared=[];Object.defineProperty(navigator,'share',{configurable:true,value:async(payload:unknown)=>(window as unknown as {shared:unknown[]}).shared.push(payload)});});
 const publication=visualStorePublications[0];
 await page.route('**/api/library/favorites**',r=>r.fulfill({json:{items:[publication],next_cursor:null}}));
 await page.goto('/library/favorites');await page.getByTestId('product-folder-favorites').click();await page.getByTestId(`share-publication-${publication.id}`).click();
 const payload=await page.evaluate(()=>(window as unknown as {shared:{url:string}[]}).shared[0]);
 expect(payload.url).toBe('http://127.0.0.1:8086/community/'+publication.id);expect(JSON.stringify(payload)).not.toContain('favorites');
});
