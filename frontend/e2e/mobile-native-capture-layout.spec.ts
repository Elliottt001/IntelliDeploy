import {expect,test} from '@playwright/test';
import {visualUser} from './mobileVisualFixtures';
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
