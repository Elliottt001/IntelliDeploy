import {createRequire} from 'node:module';
const {PNG}=createRequire(join(process.cwd(),'package.json'))('pngjs');
import {assertProductApproval,productBaselineName} from '../scripts/mobile-product-visual-contract.cjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertVisualApproval, imageHash, pairs, comparePixels } from '../scripts/mobile-visual-contract.cjs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type {components} from '@intellideploy/api-client';
import {visualJobStates,makeVisualApp,visualRankingPublications,visualProductApps,visualStorePublications,visualCommunityPublications,visualPublicPosts,visualUser,visualPrompt} from './mobileVisualFixtures';

const mode=process.env.MOBILE_VISUAL_MODE ?? 'regression';
if(!['collect','regression','approve'].includes(mode)) throw Error('Invalid visual mode');
const target=process.env.MOBILE_VISUAL_TARGET ?? 'product';
if(!['product','figma'].includes(target))throw Error('Invalid visual target');
const productResults:Record<string,unknown>[]=[];
const output=process.env.MOBILE_VISUAL_OUTPUT ?? 'artifacts/figma/mobile';
const sourceRoot=process.env.INTELLIDEPLOY_FIGMA_SOURCE ?? '/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221';
const sourceSha256=imageHash(readFileSync(join(sourceRoot,'design-data/document.kiwi.json')));
const fixtureVersion=imageHash(Buffer.concat([
 readFileSync('e2e/mobileVisualFixtures.ts'),readFileSync('features/chatbot/jobSourceFrames.ts'),
 readFileSync('../packages/api-client/openapi.json'),
]));
const collectionId=Date.now()+':'+process.pid;
const renderErrors=new WeakMap<Page,string[]>();
test.beforeEach(async({page})=>{
 const errors:string[]=[];renderErrors.set(page,errors);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',message=>{
  if(message.type()==='error'&&/Encountered|same key|Each child|React does not recognize|Rendered (more|fewer) hooks|Cannot update a component|Uncaught|Error boundary/i.test(message.text()))errors.push(message.text());
 });
});
test.afterEach(async({page},info)=>{
 const errors=renderErrors.get(page)??[];
 if(errors.length)await info.attach('render-errors',{body:JSON.stringify(errors),contentType:'application/json'});
 expect(errors,'React/page errors cannot be approved as a visual baseline').toEqual([]);
});
async function fixtures(page: Page, authenticated = true, family: 'store'|'community'|'ranking'='community') {
 if(authenticated)await page.addInitScript(()=>localStorage.setItem('token','fixture-token'));
 await page.route('**/auth/me',r=>r.fulfill({json:visualUser}));
 await page.route('**/api/community/posts**',r=>r.fulfill({json:{items:visualPublicPosts,next_cursor:null}}));
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:family==='ranking'?visualRankingPublications:family==='store'?visualStorePublications:visualCommunityPublications,next_cursor:null}}));
 await page.route('**/api/instances/fixture-instance/login-code',r=>r.fulfill({json:{code:'local-fixture-code',expires_in:60} satisfies components['schemas']['LoginCodeResponse']}));
 await page.route('**/api/library/**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
 await page.route('**/api/apps',r=>r.fulfill({json:{items:visualProductApps,next_cursor:null}}));
 const quota={available_units:900,reserved_units:100,default_budget_units:100,hard_cap_units:1000,price_version:'fixture',failed_usage_rule:'失败按实际用量结算',items:[]};
 await page.route('**/api/quota/**',r=>{
  const endpoint=new URL(r.request().url()).pathname.split('/').at(-1);
  return r.fulfill({json:endpoint==='subscription'?null: endpoint==='skus'||endpoint==='orders'?[]:quota});
 });
}
type ProductRow={actual:string;actualSha256:string;route:string;viewport:{width:number;height:number};fontScale:number;state:string};
function productRow(row:ProductRow):ProductRow{
 return {actual:row.actual,actualSha256:row.actualSha256,route:row.route,viewport:row.viewport,fontScale:row.fontScale,state:row.state};
}
function candidate(rows:ProductRow[],browserVersion:string){
 return {schema:1,sourceSha256,fixtureVersion,browserVersion,platform:process.platform,rows:rows.map(productRow)};
}
async function readApproval(){
 try{return JSON.parse(await readFile(join(output,'product-approval.json'),'utf8'));}
 catch(error){if(error instanceof SyntaxError)throw Error('Invalid product approval JSON');if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;return null;}
}
async function capture(page:Page,family:string,number:number,info:TestInfo){
 const name=`${family}-page-${String(number).padStart(2,'0')}.png`;
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all(Array.from(document.images).map(image=>image.complete?Promise.resolve():new Promise(resolve=>{image.onload=resolve;image.onerror=resolve;})));
 });
 await mkdir(join(output,'actual'),{recursive:true});
 await mkdir(join(output,'provenance'),{recursive:true});
 await page.screenshot({path:join(output,'actual',name),animations:'disabled',fullPage:false});
 const actual=await readFile(join(output,'actual',name));
 const state=visualJobStates.find(([n])=>n===number);
 const metadata={actual:name,reference:`page-${String(number).padStart(2,'0')}.png`,
  actualSha256:imageHash(actual),capturedAt:new Date().toISOString(),collectionId,
  route:new URL(page.url()).pathname,viewport:page.viewportSize()!,fontScale:1,
  browserVersion:page.context().browser()!.version(),platform:process.platform,
  fixtureVersion,sourceSha256,state:state?state[1]+':'+state[2]:number===47?'submitting':family,
  sourceMode:'schema-valid local API fixtures',reproduceCommand:'MOBILE_VISUAL_MODE=collect npm --workspace frontend run test:visual:mobile'};
 await writeFile(join(output,'provenance',name+'.json'),JSON.stringify(metadata,null,2));
 if(mode==='collect')return;
 if(target==='product'){
  const approval=await readApproval();
  if(!approval)throw Error('Explicit user screenshot approval is required before product visual regression');
  const rows:ProductRow[]=[];
  for(const row of approval.rows){
   const image=mode==='approve'?await readFile(join(output,'actual',row.actual)):await readFile(info.snapshotPath(productBaselineName(row.actual)));
   rows.push({...productRow(row),actualSha256:imageHash(image)});
  }
  assertProductApproval(approval,candidate(rows,metadata.browserVersion));
  const expected=approval.rows.find((row:ProductRow)=>row.actual===name);
  if(!expected||expected.route!==metadata.route||expected.state!==metadata.state||expected.fontScale!==metadata.fontScale)throw Error('Approved rendering state changed');
  const baselinePath=info.snapshotPath(productBaselineName(name));
  if(mode==='approve'){
   if(info.config.updateSnapshots==='none')throw Error('Baseline installation requires --update-snapshots and explicit approval');
   if(expected.actualSha256!==imageHash(actual))throw Error('Captured pixels changed since screenshot approval');
   await mkdir(join(baselinePath,'..'),{recursive:true});await writeFile(baselinePath,actual);
   productResults.push({actual:name,status:'INSTALLED',actualSha256:imageHash(actual)});
  }else{
   const baseline=PNG.sync.read(await readFile(baselinePath)),now=PNG.sync.read(actual);
   if(baseline.width!==375||baseline.height!==812||now.width!==375||now.height!==812)throw Error('Product baseline viewport changed');
   const metrics=comparePixels(now.data,baseline.data);
   productResults.push({actual:name,...metrics,actualSha256:imageHash(actual),baselineSha256:expected.actualSha256});
   await info.attach('product-comparison',{body:JSON.stringify(metrics),contentType:'application/json'});
   expect(metrics.status,'product pixels differ from the approved baseline').toBe('PASS');
  }
  return;
 }
 if(mode==='approve'||info.config.updateSnapshots!=='none'){
  const report=JSON.parse(await readFile(join(output,'visual-report.json'),'utf8'));
  assertVisualApproval(report);
  for(const row of report.formal){
   expect(imageHash(await readFile(join(output,'actual',row.actual)))).toBe(row.actualSha256);
   expect(imageHash(await readFile(join(output,'reference',row.reference)))).toBe(row.referenceSha256);
  }
 }
 await expect(page).toHaveScreenshot(name,{animations:'disabled',fullPage:false});
}
test.afterAll(async()=>{
 const rows=[];
 for(const [name]of pairs){
  try{
   const row=JSON.parse(await readFile(join(output,'provenance',name+'.json'),'utf8'));
   if(row.collectionId===collectionId)rows.push(row);
  }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
 }
 await mkdir(output,{recursive:true});
 await writeFile(join(output,'collection.json'),JSON.stringify({schema:1,status:rows.length===26?'COLLECTED':'INCOMPLETE',sourceSha256,fixtureVersion,collectionId,rows},null,2));
 if(rows.length)await writeFile(join(output,'product-candidate.json'),JSON.stringify(candidate(rows,rows[0].browserVersion),null,2));
 if(target==='product'&&mode!=='collect')await writeFile(join(output,'product-report.json'),JSON.stringify({kind:'approved-product-regression',status:productResults.length===26&&productResults.every(row=>row.status==='PASS')?'PASS':'INCOMPLETE',rows:productResults},null,2));

});
test.describe('@visual formal mobile states', () => {
  test.use({ viewport: { width: 375, height: 812 }, colorScheme: 'light', contextOptions: {reducedMotion: 'reduce'} });
  test('login page-01', async ({ page }, info) => { await fixtures(page, false); await page.goto('/login'); await expect(page.getByTestId('login-account')).toBeVisible(); await capture(page, 'login', 1, info); });
  for (const number of [2,29,30,31,32,33,34,35]) test(`home page-${number}`, async ({ page }, info) => {
    await fixtures(page); await page.goto('/'); await expect(page.getByTestId('home-mibo-open')).toBeVisible();
    const key = ({32:'store',33:'products',34:'community',35:'profile'} as Record<number,string>)[number];
    if(number===29){await page.getByTestId('home-inspiration-refresh').click();await expect(page.getByTestId('home-suggestions')).toHaveAttribute('id','188:16981');}
    if(number===30){const box=await page.getByTestId('home-mibo-avatar').boundingBox();await page.mouse.move(box!.x+box!.width/2,box!.y+box!.height/2);await page.mouse.down();await expect(page.getByTestId('home-avatar-pressed')).toBeVisible();}
    if(number===31) {await page.getByTestId('home-inspiration-refresh').click();await page.getByTestId('home-inspiration-refresh').click();await expect(page.getByTestId('home-suggestions')).toHaveAttribute('id','270:26318');}
    if (key) await page.getByTestId(`home-card-${key}`).click();
    try {await capture(page, 'home', number, info);}finally{if(number===30)await page.mouse.up();}
  });
  for (const number of [3,40]) test(`store page-${number}`, async ({ page }, info) => { await fixtures(page, false, number===3?'store':'ranking'); await page.goto(number===3?'/store':'/store/ranking'); await expect(page.getByText('笔记工具').first()).toBeVisible(); await capture(page,'store',number,info); });
  test('chatbot page-47',async({page},info)=>{
 await fixtures(page);let pending:import('@playwright/test').Route|undefined;
 await page.route('**/api/apps',r=>{if(r.request().method()==='POST'){pending=r;return;}return r.fulfill({json:{items:visualProductApps,next_cursor:null}});});
 await page.goto('/chatbot');await page.getByTestId('create-prompt').fill(visualPrompt);
 await page.getByTestId('create-app').click();
 await expect(page.getByTestId('mibo-stage')).toHaveAttribute('data-source-frame','846:3544');
 try{await capture(page,'chatbot',47,info);}finally{await pending?.abort().catch(()=>{});}
});
  test('chatbot page-46', async ({ page }, info) => { await fixtures(page); await page.goto('/chatbot'); await expect(page.getByTestId('create-prompt')).toBeVisible(); await capture(page,'chatbot',46,info); });
  for (const [number,status,phase] of visualJobStates) test(`chatbot page-${number}`,async({page},info)=>{
    await fixtures(page);
    const app:components['schemas']['AppDetail']=makeVisualApp(number,status,phase),job=app.latest_job!;
    await page.route('**/api/apps/app', r=>r.fulfill({json:app})); await page.route('**/api/jobs/job',r=>r.fulfill({json:job}));
    await page.goto('/app-detail/app'); await expect(page.getByTestId('job-status')).toBeVisible();await page.getByTestId('message-input').fill(visualPrompt);await page.getByTestId('message-input').blur(); if(status==='SUCCEEDED'){await expect(page.getByTestId('open-app')).toBeVisible();for(const url of [app.delivery!.url,app.delivery!.report_url,(app.delivery && 'artifact_url' in app.delivery ? app.delivery.artifact_url : '')])expect((await page.request.get(url)).status()).toBe(200);await page.getByTestId('open-app').click();await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:9199\/api\/platform\/callback\?code=local-fixture-code$/);await expect(page.getByRole('heading',{name:'笔记工具'})).toBeVisible();await page.goBack();await expect(page.getByTestId('job-status')).toHaveText('应用已交付');await page.getByTestId('message-input').fill(visualPrompt);await page.getByTestId('message-input').blur();} await capture(page,'chatbot',number,info);
  });
  for (const number of [56,57]) test(`products page-${number}`, async({page},info)=>{await fixtures(page);await page.goto('/app-gallery');await expect(page.getByTestId('product-folder-created')).toBeVisible();if(number===57)await page.getByTestId('product-folder-created').click();await capture(page,'products',number,info);});
  for (const number of [59,60]) test(`community page-${number}`,async({page},info)=>{
    await fixtures(page,false);await page.goto('/community');const rail=page.getByTestId('community-source-rail');await expect(rail).toBeVisible();
    if(number===60){await rail.hover();await page.mouse.wheel(94,0);await expect.poll(()=>rail.getAttribute('data-source-progress')).toBe('1');}
    await capture(page,'community',number,info);
  });
});
