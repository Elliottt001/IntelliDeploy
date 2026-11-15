import {expect,test,type Locator} from '@playwright/test';
import {installMobileSourceFixtures,expectTouchTarget,expectNoHorizontalOverflow} from './sourceAssertions';
import {sourceNode} from '../tests/figmaSource';
import {visualStorePublications} from './mobileVisualFixtures';
const widths=[320,360,375,390,430];
async function rect(target:Locator){return (await target.boundingBox())!;}
test.beforeEach(async({page})=>{await installMobileSourceFixtures(page);await page.emulateMedia({reducedMotion:'reduce'});});
test('Task3 cloud source canvas fits without shrinking glyphs or hit targets',async({page})=>{
 expect(sourceNode('270:26318').size.x).toBe(303);
 for(const width of widths){await page.setViewportSize({width,height:812});await page.goto('/');
  for(let variant=0;variant<3;variant++){const cloud=page.getByTestId('home-suggestions');await expect(cloud).toBeVisible();const box=await rect(cloud);expect(box.width,`${width} variant ${variant}`).toBeGreaterThanOrEqual(303);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);expect((await rect(cloud.locator('svg').first())).width).toBe(303);for(const target of await page.getByTestId(/^home-suggestion-/).all())await expectTouchTarget(target);await cloud.dispatchEvent('pointerdown',{pointerType:'mouse',button:0});await cloud.dispatchEvent('pointerup',{pointerType:'mouse',button:0});await page.getByTestId('home-inspiration-refresh').click();}
  await expectNoHorizontalOverflow(page);
 }
});
test('Task3 long API username stays one readable source row without colliding with question',async({page})=>{
 for(const username of ['长用户名'.repeat(18),'UnbrokenUsername'.repeat(15)])for(const width of [320,430]){await page.route('**/auth/me',r=>r.fulfill({json:{id:1,username}}));await page.setViewportSize({width,height:812});await page.goto('/');const greeting=page.getByText(`Hi！${username}✨`,{exact:true});await expect(greeting).toBeVisible();expect((await rect(greeting)).height).toBeLessThanOrEqual(49);expect(await greeting.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBe(20);const scroll=greeting.locator('..').locator('..');const access=await scroll.evaluate(n=>{n.scrollLeft=n.scrollWidth;return {left:n.scrollLeft,width:n.clientWidth,total:n.scrollWidth};});expect(access.total).toBeGreaterThan(access.width);expect(access.left).toBeGreaterThan(0);await expect(page.getByTestId('home-question')).toBeVisible();await expectTouchTarget(page.getByTestId('home-mibo-open'));}
});
test('Task3 login fits actual source hero artwork and retains the 375 origin',async({page})=>{
 const raw=sourceNode('119:76623');expect(raw.size.x).toBe(339);
 for(const width of widths){await page.setViewportSize({width,height:812});await page.goto('/login');const hero=page.getByTestId('login-source-hero');await expect(hero).toBeVisible();const box=await rect(hero);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width+0.05);expect(box.height/box.width).toBeCloseTo(raw.size.y/raw.size.x,3);if(width===375){expect(box.x).toBeCloseTo(raw.transform.m02,1);expect(box.y).toBeCloseTo(raw.transform.m12,1);expect(box.width).toBe(339);}}
});
test('Task3 Mibo greeting keeps the same source-relative anchor at compact widths',async({page})=>{
 const raw=sourceNode('845:3521');for(const width of widths){await page.setViewportSize({width,height:812});await page.goto('/chatbot');const greeting=page.getByTestId('mibo-source-greeting');await expect(greeting).toBeVisible();const canvas=await rect(page.getByTestId('mibo-art-viewport'));expect((await rect(greeting)).y-canvas.y).toBeCloseTo((raw.transform.m12-137)*Math.min(1,width/375),1);}
});
test('Task3 submitting uses original Alibaba Medium and later Job titles keep PingFang',async({page})=>{
 expect(sourceNode('846:3586').fontName.style).toBe('65 Medium');await page.route('**/api/apps',r=>r.request().method()==='POST'?new Promise<void>(()=>{}):r.fallback());await page.goto('/chatbot');await page.getByTestId('create-prompt').fill('创建测试');await page.getByTestId('create-app').click();const title=page.getByRole('heading').filter({hasText:'Mibo'});await expect(title).toBeVisible();await expect(title).toHaveCSS('font-family','AlibabaPuHuiTiMedium');await page.goto('/app-detail/app');await expect(page.getByTestId('job-status')).toHaveCSS('font-family','"PingFang SC"');
});
test('Task3 products footer uses source Light in closed and open frames',async({page})=>{
 for(const id of ['361:137','380:198'])expect(sourceNode(id).fontName.style).toBe('Light');await page.goto('/app-gallery');const footer=page.getByText('世界在你掌心…',{exact:true});await expect(footer).toHaveCSS('font-weight','300');await page.getByTestId('product-folder-created').click();await expect(footer).toHaveCSS('font-weight','300');
});
test('Task3 investigate rear-card long copy stays within its source slots',async({page})=>{
 const publications=visualStorePublications.map((p,i)=>({...p,name:`名称${i}${'长名字'.repeat(30)}`,creator:'作者'.repeat(35),summary:'长摘要'.repeat(150)}));await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:publications,next_cursor:null}}));for(const width of [320,430]){await page.setViewportSize({width,height:812});await page.goto('/store');for(const layer of ['5','10']){const name=page.getByTestId(`store-carousel-back-${layer}-name`);await expect(name).toBeAttached();const metrics=await name.evaluate(n=>({height:n.clientHeight,line:parseFloat(getComputedStyle(n).lineHeight)}));expect(metrics.height).toBeLessThanOrEqual(metrics.line+1);const summary=page.getByTestId(`store-carousel-back-${layer}-summary`);expect(await summary.evaluate(n=>getComputedStyle(n).overflow)).toBe('hidden');}}
});
test('Task3 ranking preserves complete accessible copy and navigation with enlarged text',async({page})=>{
 await page.setViewportSize({width:320,height:812});await page.goto('/store');
 const link=page.getByTestId('store-ranking-open'),label=page.getByTestId('store-ranking-label'),hint=page.getByText('按最近更新时间排序',{exact:true});
 await expect(label).toHaveText(sourceNode('270:26631').textData.characters);await expect(hint).toBeVisible();
 for(const text of [label,hint]){await text.evaluate(node=>{(node as HTMLElement).style.fontSize='28px';});await expect(text).toHaveCSS('font-size','28px');}
 await expect(link).toHaveAccessibleName('热门榜单，按最近更新时间排序');await expectTouchTarget(link);
 await link.click();await expect(page).toHaveURL(/\/store\/ranking$/);
});
test('Task3 investigate multiline large-font composer contains editable text and 44pt send',async({page})=>{
 for(const width of [320,430]){await page.setViewportSize({width,height:568});await page.goto('/chatbot');const input=page.getByTestId('create-prompt');await input.fill(Array.from({length:10},(_,i)=>`第${i}行长文本内容`).join('\n'));await input.evaluate(n=>{n.style.fontSize='28px';n.style.lineHeight='48px';});const shell=await rect(page.getByTestId('chat-composer'));const text=await rect(input);expect(text.y+text.height).toBeLessThanOrEqual(shell.y+shell.height);await expectTouchTarget(page.getByTestId('create-app'));await expectNoHorizontalOverflow(page);expect(await input.inputValue()).toContain('第9行');await input.evaluate(n=>{n.scrollTop=n.scrollHeight;});expect(await input.evaluate(n=>n.scrollTop)).toBeGreaterThan(0);}
});
