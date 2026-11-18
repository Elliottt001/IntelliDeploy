import {expect,test,type Page} from '@playwright/test';
import {expectTouchTarget,expectNoHorizontalOverflow} from './sourceAssertions';
test('login preferences stay readable without overlapping independent consent controls',async({page})=>{
 for(const width of [375,320,360,390,430]){
  await page.setViewportSize({width,height:568});await page.goto('/login');
  const remember=page.getByText('记住我',{exact:true});
  await expect(page.getByRole('checkbox',{name:'同意隐私协议',exact:true})).toHaveCount(1);
  await expect(page.getByRole('checkbox',{name:'记住我',exact:true})).toHaveCount(1);
  await remember.scrollIntoViewIfNeeded();
  expect((await remember.boundingBox())!.height,'remember label must not wrap into the submit area').toBeLessThanOrEqual(18);
  for(const id of ['login-privacy','login-privacy-link','login-remember'])await expectTouchTarget(page.getByTestId(id));
  const before=await page.getByTestId('login-privacy').getAttribute('aria-checked');
  await page.getByTestId('login-remember').click();
  await expect(page.getByTestId('login-privacy')).toHaveAttribute('aria-checked',before!);
  await expect(page.getByTestId('login-remember')).toHaveAttribute('aria-checked','true');
  await expectNoHorizontalOverflow(page);
 }
});
async function publicApi(page:Page){
 await page.route('**/auth/me',r=>r.fulfill({json:{id:1,username:'owner',email:'owner@test',is_active:true,created_at:'2026-11-18T00:00:00Z'}}));
 await page.route('**/api/quota/balance',r=>r.fulfill({json:{available_units:1000,reserved_units:0}}));
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
}
test('single unified submit preserves safe next and stores only remembered sessions',async({page})=>{
 await publicApi(page);let requests=0;
 await page.route('**/auth/exchange',async r=>{requests++;await new Promise(resolve=>setTimeout(resolve,100));await r.fulfill({json:{access_token:'issued',token_type:'bearer',created:true}});});
 await page.goto('/login?next=%2Fstore');
 await page.getByTestId('login-account').fill('new@test');await page.getByTestId('login-password').fill('valid-password');
 await page.getByTestId('login-privacy').click();await page.getByTestId('login-submit').click();
 await expect(page).toHaveURL(/\/store$/);expect(requests).toBe(1);
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBeNull();
 await page.goto('/login');await page.getByTestId('login-account').fill('new@test');await page.getByTestId('login-password').fill('valid-password');
 await page.getByTestId('login-privacy').click();await page.getByTestId('login-remember').click();await page.getByTestId('login-submit').click();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('token'))).toBe('issued');
});
test('login source tree has no duplicate-key errors',async({page})=>{
 const errors:string[]=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('/login');await expect(page.getByTestId('login-source-hero')).toBeVisible();
 const duplicates=errors.filter(x=>x.includes('same key'));console.log('DUPLICATE_KEY_EVIDENCE',JSON.stringify(duplicates));expect(duplicates).toEqual([]);
});
test('register redirects and recovery reports real unavailable state',async({page})=>{
 await page.goto('/register?next=%2Fstore');await expect(page).toHaveURL(/\/login\?next=%2Fstore$/);
 await page.getByRole('button',{name:'忘记密码？'}).click();await expect(page).toHaveURL(/\/password-recovery/);
 await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:503,json:{error:{message:'密码恢复服务尚未配置'}}}));
 await page.getByTestId('recovery-account').fill('owner@test');await page.getByTestId('recovery-request').click();
 await expect(page.getByRole('alert')).toContainText('尚未配置');await expect(page.getByTestId('recovery-code')).toHaveCount(0);
});
for(const width of [320,375,430])test(`changed login controls fit ${width}pt and a short keyboard screen`,async({page})=>{
 await page.setViewportSize({width,height:568});await page.goto('/login');
 await page.getByTestId('login-account').fill('owner@test');await page.getByTestId('login-password').fill('password');await page.getByTestId('login-password').focus();
 for(const id of ['login-account','login-password','login-privacy','login-remember','login-submit','login-google','login-github','login-apple']){
  const target=page.getByTestId(id);await target.scrollIntoViewIfNeeded();const box=(await target.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);
 }
 await page.getByTestId('login-submit').scrollIntoViewIfNeeded();await expect(page.getByTestId('login-submit')).toBeInViewport();
});
