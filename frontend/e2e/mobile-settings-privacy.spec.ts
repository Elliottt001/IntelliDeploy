import {expect,test} from '@playwright/test';
test('anonymous settings and privacy are readable and closable',async({page})=>{
 await page.goto('/login');await page.getByRole('button',{name:'设置',exact:true}).click();
 await expect(page).toHaveURL(/\/settings/);await expect(page.getByText('登录后查看账号与额度')).toBeVisible();
 await page.getByRole('button',{name:'隐私协议',exact:true}).click();
 await expect(page).toHaveURL(/\/privacy/);await expect(page.getByText('账号与联系方式')).toBeVisible();
 await page.getByRole('button',{name:'返回',exact:true}).click();await expect(page).toHaveURL(/\/settings/);
});
test('settings logs out and clears persistent credentials',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('token','fixture'));
 await page.route('**/auth/me',r=>r.fulfill({json:{id:1,username:'owner'}}));
 await page.route('**/api/quota/balance',r=>r.fulfill({json:{available_units:1000,reserved_units:0}}));
 await page.goto('/settings');await expect(page.getByText('当前账号：owner')).toBeVisible();
 await page.getByRole('button',{name:'退出登录'}).click();await expect(page).toHaveURL(/\/login/);
 expect(await page.evaluate(()=>localStorage.getItem('token'))).toBeNull();
});
test('privacy reading is independent from consent and has a 44pt target',async({page})=>{
 await page.goto('/login');const link=page.getByTestId('login-privacy-link');await link.scrollIntoViewIfNeeded();const box=(await link.boundingBox())!;
 expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
 await link.click();await expect(page).toHaveURL(/\/privacy/);await page.getByRole('button',{name:'返回',exact:true}).click();
 await expect(page.getByTestId('login-privacy')).toHaveAttribute('aria-checked','false');
});
