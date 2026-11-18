import {expect,test,type Page,type Route} from '@playwright/test';
async function begin(page:Page,account='owner@example.com'){
 await page.goto('/password-recovery');
 await page.getByTestId('recovery-account').fill(account);
 await page.getByTestId('recovery-request').click();
 await expect(page.getByTestId('recovery-code')).toBeVisible();
}
const accepted={message:'若账号存在且可用，验证码将发送至相应联系方式'};
test('resend waits for elapsed cooldown and honors a longer server retry window',async({page})=>{
 await page.clock.install();let requests=0;
 await page.route('**/auth/password-recovery/request',r=>{
  requests++;return requests===3?r.fulfill({status:429,headers:{'Retry-After':'120','Access-Control-Expose-Headers':'Retry-After'},json:{error:{message:'请求过于频繁'}}}):r.fulfill({status:202,json:accepted});
 });
 await begin(page);const resend=page.getByTestId('recovery-resend');
 await expect(resend).toBeDisabled();await page.clock.fastForward(61000);await expect(resend).toBeEnabled();
 const second=page.waitForResponse(r=>r.url().endsWith('/auth/password-recovery/request')&&r.status()===202);
 await resend.click();await second;await expect(page.getByTestId('recovery-cooldown')).toBeVisible();expect(requests).toBe(2);
 await page.clock.fastForward(61000);await expect(resend).toBeEnabled();await resend.click();await expect(page.getByRole('alert')).toContainText('请求过于频繁');
 await page.clock.fastForward(61000);await expect(resend).toBeDisabled();
 await page.clock.fastForward(60000);await expect(resend).toBeEnabled();
});
test('invalid code or password bytes cannot be submitted and changing account clears secrets',async({page})=>{
 await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:202,json:accepted}));
 await begin(page);
 await page.getByTestId('recovery-code').fill('12345678');
 await page.getByTestId('recovery-password').fill('中'.repeat(25));
 await expect(page.getByTestId('recovery-confirm')).toBeDisabled();
 await page.getByTestId('recovery-password').fill(' valid-password ');
 await expect(page.getByTestId('recovery-confirm')).toBeEnabled();
 await page.getByRole('button',{name:'修改恢复账号',exact:true}).click();
 await expect(page.getByTestId('recovery-code')).toHaveCount(0);
 await page.getByTestId('recovery-account').fill('other@example.com');await page.getByTestId('recovery-request').click();
 await expect(page.getByTestId('recovery-code')).toHaveValue('');
 await expect(page.getByTestId('recovery-password')).toHaveValue('');
});
test('successful reset preserves password whitespace, clears secrets and returns to login',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('token','old-session'));
 await page.route('**/auth/me',r=>r.fulfill({json:{id:1,username:'owner',email:'owner@example.com',is_active:true,created_at:'2026-11-18T00:00:00Z'}}));
 await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:202,json:accepted}));
 await page.route('**/auth/password-recovery/confirm',r=>{
  expect(r.request().postDataJSON()).toEqual({account:'owner@example.com',code:'12345678',new_password:' valid-password '});
  return r.fulfill({status:204});
 });
 await begin(page);await page.getByTestId('recovery-code').fill('12345678');await page.getByTestId('recovery-password').fill(' valid-password ');
 await page.getByTestId('recovery-confirm').click();
 await expect(page.getByText('密码已重置，请使用新密码登录')).toBeVisible();
 await expect(page.getByTestId('recovery-password')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBeNull();
 await page.getByRole('button',{name:'返回登录',exact:true}).click();await expect(page).toHaveURL(/\/login$/);
});
test('resetting a different mailbox does not log out the currently authenticated owner',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('token','other-session'));
 await page.route('**/auth/me',r=>r.fulfill({json:{id:2,username:'other',email:'other@example.com',is_active:true,created_at:'2026-11-18T00:00:00Z'}}));
 await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:202,json:accepted}));
 await page.route('**/auth/password-recovery/confirm',r=>r.fulfill({status:204}));
 await begin(page);await page.getByTestId('recovery-code').fill('12345678');await page.getByTestId('recovery-password').fill('replacement-password');
 await page.getByTestId('recovery-confirm').click();await expect(page.getByText('密码已重置，请使用新密码登录')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBe('other-session');
});
test('leaving a pending reset prevents it from clearing a later session',async({page})=>{
 await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:202,json:accepted}));
 let pending:Route|undefined;
 await page.route('**/auth/password-recovery/confirm',r=>{pending=r;});
 await begin(page);await page.getByTestId('recovery-code').fill('12345678');await page.getByTestId('recovery-password').fill('replacement-password');
 await page.getByTestId('recovery-confirm').click();await expect.poll(()=>Boolean(pending)).toBe(true);
 await page.getByRole('button',{name:'返回登录',exact:true}).click();await expect(page).toHaveURL(/\/login$/);
 await page.evaluate(()=>localStorage.setItem('token','new-session'));
 const completed=page.waitForResponse(r=>r.url().endsWith('/auth/password-recovery/confirm'));
 await pending!.fulfill({status:204});await completed;
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBe('new-session');
});
