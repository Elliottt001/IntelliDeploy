import {expect,test} from '@playwright/test';
import {makeVisualApp} from './mobileVisualFixtures';
test('notifications read real task state and switching accounts removes rows and read state',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('token'))localStorage.setItem('token','account-a');localStorage.setItem('intellideploy:1:task-notification-read','["1:job:0:RUNNING"]');});
 await page.route('**/auth/me',r=>r.fulfill({json:{id:r.request().headers().authorization==='Bearer account-b'?2:1,username:'owner'}}));
 await page.route('**/api/quota/balance',r=>r.fulfill({json:{available_units:1000,reserved_units:0}}));
 await page.route('**/api/apps',r=>r.fulfill({json:{items:r.request().headers().authorization==='Bearer account-b'?[]:[{id:'app',name:'账号A任务'}],next_cursor:null}}));
 const app=makeVisualApp(52,'RUNNING','building');
 await page.route('**/api/apps/app',r=>r.fulfill({json:app}));
 await page.goto('/notifications');await expect(page.getByTestId('notification-job')).toContainText('账号A任务');
 await page.getByRole('button',{name:'账号与设置'}).click();await page.getByRole('button',{name:'退出登录'}).click();
 await page.route('**/auth/exchange',r=>r.fulfill({json:{access_token:'account-b',token_type:'bearer',created:false}}));
 await page.getByTestId('login-account').fill('b@test');await page.getByTestId('login-password').fill('password');await page.getByTestId('login-privacy').click();await page.getByTestId('login-remember').click();await page.getByTestId('login-submit').click();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('token'))).toBe('account-b');
 await page.goto('/notifications');await expect(page.getByText('暂无任务更新')).toBeVisible();await expect(page.getByText('账号A任务')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('intellideploy:2:task-notification-read'))).toBeNull();
});
