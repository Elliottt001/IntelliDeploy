import {expect, test} from '@playwright/test';
import {sourceBox, sourceNode} from '../tests/figmaSource';
import {visualStorePublications} from './mobileVisualFixtures';
test('store control labels fit on one readable line inside the source capsules',async({page})=>{
 await page.route('**/api/community/apps**',r=>r.fulfill({json:{items:visualStorePublications,next_cursor:null}}));
 for(const width of [320,375,430]){
  await page.setViewportSize({width,height:812});await page.goto('/store');
  for(const key of ['ranking','category','filter']){
   const label=page.getByTestId('store-'+key+'-label');
   const paintedLines=await label.evaluate(node=>{
    const range=document.createRange();range.selectNodeContents(node);
    return Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0).map(r=>r.y);
   });
   expect(new Set(paintedLines).size,key+' must not wrap or clip into another line').toBe(1);
  }
 }
});

test('Store03 missing controls retain source artwork inside separate active 44pt targets', async ({page}) => {
  await page.route('**/api/community/apps**', route => route.fulfill({json: {items: visualStorePublications, next_cursor: null}}));
  const controls = [
    {key: 'category', surface: '270:26632', text: '270:26633', label: 'APP分类'},
    {key: 'filter', surface: '270:26634', text: '270:26635', label: '筛选'},
  ];
  const cdp = await page.context().newCDPSession(page);
  for (const insets of [{top: 0, left: 0, right: 0, bottom: 0}, {top: 60, left: 17, right: 9, bottom: 16}]) {
    await (cdp.send as (method: string, params: unknown) => Promise<unknown>)('Emulation.setSafeAreaInsetsOverride', {insets});
    for (const width of [320, 360, 375, 390, 430]) {
      await page.setViewportSize({width, height: 812});
      await page.goto('/store');
      const targets = [page.getByTestId('store-ranking-open')];
      for (const control of controls) {
        const target = page.getByTestId(`store-${control.key}-open`);
        await expect(target).toBeVisible();
        await expect(target).toBeEnabled();
        await expect(target).toHaveAttribute('aria-label', control.label);
        targets.push(target);
        const box = (await target.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(insets.left);
        expect(box.x + box.width).toBeLessThanOrEqual(width - insets.right);
        const text = page.getByTestId(`store-${control.key}-label`), rawText = sourceNode(control.text);
        await expect(text).toHaveText(rawText.textData.characters);
        await expect(text).toHaveCSS('font-size', `${rawText.fontSize}px`);
        await expect(text).toHaveCSS('line-height', `${rawText.lineHeight.value}px`);
        await expect(text).toHaveCSS('font-weight', '500');
        await expect(text).toHaveCSS('color', 'rgb(0, 0, 0)');
        const surface = page.getByTestId(`store-${control.key}-surface`);
        const rawSurface = sourceNode(control.surface);
        const path = surface.locator(`path[data-source-node="${control.surface}"]`);
        await expect(path).toHaveCount(1);
        await expect(path).toHaveAttribute('opacity', String(rawSurface.fillPaints[0].opacity));
        const rawColor = rawSurface.fillPaints[0].color;
        const fill = '#' + [rawColor.r, rawColor.g, rawColor.b].map(channel => Math.round(channel * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
        await expect(path).toHaveAttribute('fill', fill);
        await expect(surface.locator('feOffset')).toHaveAttribute('dx', '2');
        await expect(surface.locator('feOffset')).toHaveAttribute('dy', '2');
        await expect(surface.locator('feGaussianBlur')).toHaveAttribute('stdDeviation', '2');
        await expect(surface.locator('feFlood')).toHaveAttribute('flood-opacity', '0.25');
        if (width === 375 && insets.top === 0) {
          for (const [element, id] of [[surface, control.surface], [text, control.text]] as const) {
            const actual = (await element.boundingBox())!, raw = sourceBox('270:26597', id);
            expect(actual.x).toBeCloseTo(raw.x, 1);
            expect(actual.y).toBeCloseTo(raw.y, 1);
            if(element===surface)expect(actual.width).toBeCloseTo(raw.width,1);
            else{expect(actual.width).toBeGreaterThanOrEqual(raw.width);expect(actual.width).toBeLessThanOrEqual(rawSurface.size.x);}
            expect(actual.height).toBeCloseTo(raw.height, 1);
          }
        }
      }
      const boxes = await Promise.all(targets.map(target => target.boundingBox()));
      for (let index = 1; index < boxes.length; index++) expect(boxes[index]!.x).toBeGreaterThanOrEqual(boxes[index - 1]!.x + boxes[index - 1]!.width);
      await expect(page.getByText('按最近更新时间排序', {exact: true})).toBeVisible();
      await expect(page.getByText('按最近更新时间排序', {exact: true})).toHaveCSS('font-size', '11px');
      // Restoring the missing controls must preserve the source foreground
      // offset rather than add a new row above the carousel.
      const search = (await page.getByTestId('store-search-surface').boundingBox())!;
      const card = (await page.getByTestId(`store-carousel-card-${visualStorePublications[0].id}`).boundingBox())!;
      const rawCard = sourceBox('270:26597', '270:26713'), rawSearch = sourceBox('270:26597', '270:26623');
      expect(card.y - search.y).toBeCloseTo(rawCard.y - rawSearch.y, 1);
      await page.getByTestId('store-ranking-open').click();
      await expect(page).toHaveURL(/\/store\/ranking$/);
    }
  }
});
