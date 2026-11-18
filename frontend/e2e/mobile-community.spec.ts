import {expect,test,type Page} from '@playwright/test';
import {sourceBox} from '../tests/figmaSource';
import {installMobileSourceFixtures} from './sourceAssertions';

test('community renders real post fixtures and all six full texts remain reachable',async({page})=>{
 await installMobileSourceFixtures(page);await page.goto('/community');
 await expect(page.getByTestId('community-card-body').first()).toContainText('测试正文 1');
 for(let n=1;n<=6;n++) await expect(page.getByTestId(`community-post-post-${n}`)).toContainText(`测试正文 ${n}`);
 await expect(page.getByTestId('community-post-post-1')).toContainText('很长的作者名字');
 await expect(page.getByTestId('community-post-post-1')).toContainText('正文末尾完整可读');
 await expect(page.getByTestId(/^discovery-publication-/)).toHaveCount(0);
 await expect(page.getByText('精选内容暂未开放')).toBeVisible();
});

test('community formal 59 source geometry includes controls featured and scroll indicator',async({page})=>{
 await installMobileSourceFixtures(page);await page.goto('/community');
 const rail=page.getByTestId('community-source-rail'),first=page.getByTestId('community-source-card-primary');
 await expect(rail).toBeVisible();
 const raw=sourceBox('168:6358','825:5887');
 expect((await rail.boundingBox())!.x).toBeCloseTo(raw.x,2);
 expect((await rail.boundingBox())!.y).toBeCloseTo(raw.y,2);
 expect((await page.getByTestId('community-source-title').boundingBox())!.y).toBeCloseTo(105,2);
 expect((await first.boundingBox())!.width).toBeCloseTo(145.5,1);
 expect((await first.boundingBox())!.height).toBeCloseTo(345.5,1);
 for(const id of ['top','search','bell']) await expect(page.getByTestId(`community-control-${id}`)).toBeEnabled();
 expect((await page.getByTestId('community-indicator').boundingBox())!.y).toBeCloseTo(776,2);
 expect((await page.getByTestId('community-featured-unavailable').boundingBox())!.y).toBeCloseTo(549.5,2);
});

async function dragRail(page:Page,dx:number,dy=0){
 const rail=page.getByTestId('community-source-rail'),responder=page.getByTestId('community-source-drag-responder'),box=(await responder.boundingBox())!;
 await page.mouse.move(box.x+Math.min(80,box.width/2),box.y+80);
 await page.mouse.down();
 await page.mouse.move(box.x+Math.min(80,box.width/2)+dx,box.y+80+dy,{steps:6});
 await page.mouse.up();
 return rail;
}

test('community 59/60 drag follows the original rail delta, reverse motion and reduced motion snaps',async({page})=>{
 await installMobileSourceFixtures(page);await page.goto('/community');
 const rail=page.getByTestId('community-source-rail');
 await expect(rail).toHaveAttribute('data-source-motion','825:5887->825:6452');
 await expect(rail).toHaveAttribute('data-source-reverse-motion','825:6488->168:6358');
 await expect(rail).toHaveAttribute('data-source-duration-ms','300.00001192092896');
 await expect(rail).toHaveAttribute('data-source-easing','INOUT_CUBIC');
 await expect(rail).toHaveAttribute('data-source-progress','0');
 await dragRail(page,-120);
 await expect.poll(()=>rail.evaluate(element=>new DOMMatrix(getComputedStyle(element).transform).m41)).toBeLessThan(-1);
 await expect.poll(()=>rail.getAttribute('data-source-progress')).toBe('1');
 await expect.poll(()=>rail.evaluate(element=>new DOMMatrix(getComputedStyle(element).transform).m41)).toBeCloseTo(-94,1);
 await dragRail(page,120);
 await expect.poll(()=>rail.getAttribute('data-source-progress')).toBe('0');
 await page.emulateMedia({reducedMotion:'reduce'});await dragRail(page,-120);
 await expect.poll(()=>rail.getAttribute('data-source-progress')).toBe('1');
 expect((await rail.boundingBox())!.x).toBeCloseTo(sourceBox('825:6452','825:6488').x,1);
 expect((await page.getByTestId('community-indicator-handle').boundingBox())!.x).toBeCloseTo(154,1);
 const reduced=await rail.evaluate(element=>new DOMMatrix(getComputedStyle(element).transform).m41);
 expect(reduced).toBeCloseTo(-94,1);
});

test('community vertical drag does not claim the source rail gesture',async({page})=>{
 await installMobileSourceFixtures(page);await page.goto('/community');
 const rail=await dragRail(page,8,130);
 await page.waitForTimeout(350);
 const reset=await rail.evaluate(element=>new DOMMatrix(getComputedStyle(element).transform).m41);
 expect(reset).toBeCloseTo(0,1);
});

test('320/360/375/390/430 widths keep source shell inside the viewport and 44pt controls',async({page})=>{
 await installMobileSourceFixtures(page);
 for(const width of [320,360,375,390,430]){
  await page.setViewportSize({width,height:812});await page.goto('/community');
  for(const target of [page.getByRole('button',{name:'返回首页'}),page.getByRole('button',{name:'分享广场公开入口'}),page.getByTestId('community-source-card-primary')]){
   const box=await target.boundingBox();expect(box).not.toBeNull();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.height).toBeGreaterThanOrEqual(44);expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+Math.min(box!.width,width)).toBeLessThanOrEqual(width+1);
  }
  await expect(page.getByTestId('mobile-community')).toHaveCSS('transform','none');
 }
});

test('actual blurred atmosphere output stops at the enabled source frame edge',async({page})=>{
 await installMobileSourceFixtures(page);await page.goto('/community');const svg=page.getByTestId('community-atmosphere');
 const pixels=await svg.evaluate(async element=>{
  const clone=element.cloneNode(true) as SVGSVGElement;clone.setAttribute('width','375');clone.setAttribute('height','812');clone.removeAttribute('style');clone.querySelector(':scope > rect')!.remove();
  const image=new Image();image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;await image.decode();const canvas=document.createElement('canvas');canvas.width=375;canvas.height=812;const context=canvas.getContext('2d')!;context.drawImage(image,0,0);const data=context.getImageData(0,0,375,812).data;
  let below=0,inside=0;for(let x=0;x<375;x++){below+=data[(700*375+x)*4+3];inside+=data[(600*375+x)*4+3];}return {below,inside};
 });
 expect(pixels.inside).toBeGreaterThan(0);expect(pixels.below).toBe(0);
 await expect(svg.locator('clipPath rect')).toHaveAttribute('height','611.3303833007812');
});

async function publicationDetailFixture(page:Page){
 const stamp='2026-11-10T00:00:00Z';
 const publication={id:'shared',app_id:'owner-app',instance_id:'shared-instance',version_id:'v1',name:'共享笔记',summary:'记录自己的笔记',features:['记录历史'],creator:'作者',preview_url:null,url:'https://fixture-app.example',available:true,payer_policy:'VISITOR',sponsor_period:'DAY',sponsor_limit_units:10000,copy_url:'/api/publications/shared/copies',updated_at:stamp};
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:[publication],next_cursor:null}}));
 await page.route('**/api/publications/shared',r=>r.fulfill({json:publication}));
 return publication;
}

for(const action of ['收藏应用','创建我的副本'])test(`store-opened public detail ${action} retains the existing login boundary`,async({page})=>{
 await publicationDetailFixture(page);await page.route('**/auth/me',r=>r.fulfill({status:401,json:{detail:'请登录'}}));
 await page.route('**/api/library/favorites**',r=>r.fulfill({status:401,json:{error:{message:'请登录'}}}));
 await page.goto('/store');await page.getByTestId('store-open-shared').click();await expect(page).toHaveURL(/\/community\/shared$/);
 await page.getByRole('button',{name:action,exact:true}).click();await expect(page).toHaveURL(/\/login\?next=%2Fcommunity%2Fshared$/);
});

test('source controls retain unclipped non-overlapping 44pt targets and asymmetric safe areas',async({page})=>{
 await installMobileSourceFixtures(page);
 const cdp=await page.context().newCDPSession(page);
 for(const inset of [{left:0,right:0,top:0,bottom:0},{left:28,right:8,top:60,bottom:16}]){
  await (cdp.send as (method:string,params:unknown)=>Promise<unknown>)('Emulation.setSafeAreaInsetsOverride',{insets:inset});
  for(const width of [320,360,375,390,430]){
   await page.setViewportSize({width,height:812});await page.goto('/community');
   const boxes=[];
   for(const key of ['top','search','bell']){
    const control=page.getByTestId(`community-control-${key}`);await expect(control).toBeVisible();
    const box=(await control.boundingBox())!;boxes.push(box);
    expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(inset.left);expect(box.x+box.width).toBeLessThanOrEqual(width-inset.right);
    expect(await control.evaluate(element=>{const b=element.getBoundingClientRect();for(let p=element.parentElement;p;p=p.parentElement){const style=getComputedStyle(p);if(['hidden','auto','scroll'].includes(style.overflowX)){const r=p.getBoundingClientRect();if(b.left<r.left-.1||b.right>r.right+.1)return false;}}return true;})).toBe(true);
   }
   expect(boxes[0].x+boxes[0].width).toBeLessThanOrEqual(boxes[1].x);expect(boxes[1].x+boxes[1].width).toBeLessThanOrEqual(boxes[2].x);
   expect((await page.getByTestId('community-source-rail').boundingBox())!.x).toBeCloseTo(inset.left+21,1);
  }
 }
});

test('community loading error retry empty and cursor pages are rendered truthfully',async({page})=>{
 await installMobileSourceFixtures(page);
 let release:()=>void=()=>{},attempt=0;
 const gate=new Promise<void>(r=>release=r);
 await page.route('**/api/community/posts**',async route=>{
  const cursor=new URL(route.request().url()).searchParams.get('cursor');
  if(cursor){await route.fulfill({json:{items:[{id:'page2',author:'第二页作者',title:'第二页',body:'第二页完整正文',tags:[],created_at:'2026-11-14T00:00:00Z'}],next_cursor:null}});return;}
  attempt++;
  if(attempt===1){await gate;await route.fulfill({status:503,json:{detail:'offline'}});return;}
  await route.fulfill({json:{items:attempt===2?[]:[{id:'page1',author:'第一页作者',title:'第一页',body:'第一页完整正文',tags:[],created_at:'2026-11-14T00:00:00Z'}],next_cursor:attempt===2?null:'cursor-page2'}});
 });
 await page.goto('/community');await expect(page.getByTestId('community-loading')).toBeVisible();release();
 await expect(page.getByText('帖子暂时无法加载，请重试。')).toBeVisible();await page.getByRole('button',{name:'重试',exact:true}).click();
 await expect(page.getByText('暂时没有公开帖子')).toBeVisible();await page.getByRole('button',{name:'重试',exact:true}).click();
 await expect(page.getByTestId('community-post-page1')).toContainText('第一页完整正文');
 await page.getByRole('button',{name:'加载更多帖子',exact:true}).click();
 await expect(page.getByTestId('community-post-page2')).toContainText('第二页完整正文');
 await expect(page.getByRole('button',{name:'加载更多帖子',exact:true})).toHaveCount(0);
});

test('community recovers in place after a pending response sees a changed identity token',async({page})=>{
 await installMobileSourceFixtures(page);
 let release:()=>void=()=>{},request=0;const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('**/api/community/posts**',async route=>{
  const first=++request===1;if(first)await gate;
  await route.fulfill({json:{items:[{id:first?'old-account':'new-account',author:'恢复作者',title:'恢复帖子',body:first?'旧身份正文':'新身份完整正文',tags:[],created_at:'2026-11-14T00:00:00Z'}],next_cursor:null}});
 });
 await page.goto('/community');await expect(page.getByTestId('community-loading')).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('token','replacement-account-token'));release();
 await expect(page.getByText('登录状态已变化，请重试读取帖子。')).toBeVisible();
 await expect(page.getByTestId('community-post-old-account')).toHaveCount(0);
 await page.getByRole('button',{name:'重试',exact:true}).click();
 await expect(page.getByTestId('community-post-new-account')).toContainText('新身份完整正文');
 await expect(page).toHaveURL(/\/community$/);
});

test('community recovers in place when a 401 clears the pending request token',async({page})=>{
 await installMobileSourceFixtures(page);let request=0;
 await page.route('**/api/community/posts**',async route=>{
  if(++request===1){await route.fulfill({status:401,json:{detail:'expired token'}});return;}
  await route.fulfill({json:{items:[{id:'anonymous-recovery',author:'公开作者',title:'恢复后的公开帖子',body:'匿名重新读取成功',tags:[],created_at:'2026-11-14T00:00:00Z'}],next_cursor:null}});
 });
 await page.goto('/community');
 await expect(page.getByTestId('community-post-anonymous-recovery')).toContainText('匿名重新读取成功');
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBeNull();
 await expect(page).toHaveURL(/\/community$/);
});
