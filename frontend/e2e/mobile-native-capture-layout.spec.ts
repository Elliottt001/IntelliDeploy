import {expect,test} from '@playwright/test';
import {visualUser} from './mobileVisualFixtures';
import {installMobileSourceFixtures} from './sourceAssertions';
test('home shared greeting owns measurable source bounds for native snapshot capture',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('token','fixture-token'));
 await page.route('**/auth/me',r=>r.fulfill({json:visualUser}));
 await page.route('**/api/community/**',r=>r.fulfill({json:{items:[],next_cursor:null}}));
 await page.goto('/');await expect(page.getByTestId('home-bottom-nav')).toBeVisible();
 const node=page.locator('[data-source-smart-id="270:26287"]');
 const bounds=await node.boundingBox();
 expect(bounds?.width).toBeGreaterThan(0);
 expect(bounds?.height,'zero-height shared nodes permanently block native presentation readiness').toBe(66);
});
test('the saved task and composer remain reachable below the Mibo welcome artwork on a short screen',async({page})=>{
 await installMobileSourceFixtures(page);
 await page.addInitScript(userId=>localStorage.setItem(`intellideploy:${userId}:last-app`,'native-restore-app'),visualUser.id);
 await page.route('**/auth/me',r=>r.fulfill({json:visualUser}));
 await page.setViewportSize({width:320,height:568});await page.goto('/chatbot');
 await page.getByTestId('create-prompt').scrollIntoViewIfNeeded();await expect(page.getByTestId('create-prompt')).toBeInViewport();
 await page.getByTestId('last-app').scrollIntoViewIfNeeded();await expect(page.getByTestId('last-app')).toBeInViewport();
});
