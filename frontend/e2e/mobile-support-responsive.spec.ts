import {mkdir,writeFile} from 'node:fs/promises';
import {expect,test,type Page} from '@playwright/test';
import {installMobileSourceFixtures,expectNoHorizontalOverflow,expectTouchTarget} from './sourceAssertions';
import {makeVisualApp,visualStorePublications,visualUser} from './mobileVisualFixtures';
async function supportFixtures(page:Page){
 await installMobileSourceFixtures(page);
 await page.route('**/auth/me',r=>r.fulfill({json:visualUser}));
 await page.route('**/api/quota/**',r=>{
  const endpoint=new URL(r.request().url()).pathname.split('/').at(-1);
  return r.fulfill({json:endpoint==='subscription'?null:endpoint==='skus'||endpoint==='orders'?[]:{available_units:900,reserved_units:100,default_budget_units:100,hard_cap_units:1000,price_version:'fixture',failed_usage_rule:'按实际使用结算',items:[]}});
 });
 await page.route('**/api/library/**',r=>r.fulfill({json:{items:[visualStorePublications[0]],next_cursor:null}}));
 await page.route('**/api/publications/notes',r=>r.fulfill({json:visualStorePublications[0]}));
 await page.route('**/api/apps/*',r=>{
  const id=new URL(r.request().url()).pathname.split('/').at(-1)!;
  const app=makeVisualApp(49,'RUNNING','clarifying');app.id=id;
  if(app.active_job){app.active_job.id='job-'+id;app.active_job.app_id=id;app.active_job_id=app.active_job.id;}
  app.latest_job=app.active_job;
  return r.fulfill({json:app});
 });
 await page.route('**/api/jobs/*',r=>{
  const id=new URL(r.request().url()).pathname.split('/').at(-1)!;
  return r.fulfill({json:{...makeVisualApp(49,'RUNNING','clarifying').latest_job,id,app_id:id.replace(/^job-/,'')}});
 });
}
test.use({contextOptions:{reducedMotion:'reduce'}});
for(const width of [320,360,375,390,430])test('support routes remain reachable and scrollable at '+width+'pt',async({page},info)=>{
 test.setTimeout(90000);
 await supportFixtures(page);await page.setViewportSize({width,height:568});
 const paths=['/settings','/privacy','/password-recovery','/notifications','/billing','/community/notes','/library/favorites','/library/recent','/app-detail/app'];
 for(const path of paths){
  await page.goto(path);
  if(path==='/privacy'){await page.getByText('阅读与同意',{exact:true}).scrollIntoViewIfNeeded();await expect(page.getByText('阅读与同意',{exact:true})).toBeInViewport();}
  if(path==='/notifications')await expect(page.getByTestId('notification-job-product-1')).toBeVisible();
  if(path==='/settings')await expect(page.getByText('当前账号：Oasis')).toBeVisible();
  if(path==='/billing')await expect(page.getByText('可用额度：900',{exact:true})).toBeVisible();
  if(path==='/app-detail/app')await expect(page.getByTestId('job-status')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  for(const target of await page.getByRole('button').all()){
   if(await target.isVisible())await expectTouchTarget(target);
  }
  const name=path.replaceAll('/','-').slice(1)+'-'+width+'.png';
  await mkdir('artifacts/figma/mobile/supplemental',{recursive:true});
  await page.screenshot({path:'artifacts/figma/mobile/supplemental/'+name});
  await writeFile('artifacts/figma/mobile/supplemental/'+name+'.json',JSON.stringify({route:path,viewport:{width,height:568},sourceMode:'fixture',platform:'mobile browser',nativeSystemFontScale:'NOT_RUN'},null,2));
 }
 await info.attach('supplemental-route-coverage',{body:JSON.stringify(paths),contentType:'application/json'});
});
test('settings recovers an actual failed read without leaving the page',async({page})=>{
 await supportFixtures(page);let failed=true;
 await page.route('**/auth/me',r=>failed?r.fulfill({status:503,json:{detail:'temporary'}}):r.fulfill({json:visualUser}));
 await page.goto('/settings');await expect(page.getByRole('alert')).toBeVisible();
 const retry=page.getByRole('button',{name:'重试读取账号与额度',exact:true});
 await expect(retry).toBeVisible();failed=false;await retry.click();
 await expect(page.getByText('当前账号：Oasis')).toBeVisible();await expect(page.getByText('可用额度：900')).toBeVisible();
 await expect(page.getByRole('alert')).toHaveCount(0);await expect(page).toHaveURL(/\/settings$/);
});
