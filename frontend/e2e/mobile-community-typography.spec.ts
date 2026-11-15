import {expect, test, type Page} from '@playwright/test';
import {sourceBox, sourceNode} from '../tests/figmaSource';
import {installMobileSourceFixtures} from './sourceAssertions';

async function prepare(page: Page) {
  await installMobileSourceFixtures(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/community');
  await expect(page.getByTestId('community-card-author').first()).toBeVisible();
}
async function setState(page: Page, moved: boolean) {
  const responder = page.getByTestId('community-source-drag-responder'), box = (await responder.boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 80 + (moved ? -120 : 120), box.y + 80, {steps: 6});
  await page.mouse.up();
  await expect(page.getByTestId('community-source-rail')).toHaveAttribute('data-source-progress', moved ? '1' : '0');
}

test('community tall and standard body typography matches both formal source states at five widths', async ({page}) => {
  await prepare(page);
  for (const width of [320,360,375,390,430]) {
    await page.setViewportSize({width,height:812});
    for (const moved of [false,true]) {
      if (moved) await setState(page,true);
      for (const [key, timeId, bodyId] of moved
        ? [['primary','825:6513','825:6515'],['standard','825:6552','825:6554']]
        : [['primary','270:24551','270:24553'],['standard','270:24575','270:24577']]) {
        const card = page.getByTestId(`community-source-card-${key}`);
        const time = card.getByTestId('community-card-time'), rawTime = sourceNode(timeId);
        await expect.soft(time).toHaveCSS('font-weight','500');
        await expect(time).toHaveCSS('font-size',`${rawTime.fontSize}px`);
        await expect(time).toHaveCSS('line-height',`${rawTime.lineHeight.value}px`);
        // The title is the first Text, the actual full API body the second.
        const body = card.getByTestId('community-card-body').locator(':scope > div > div').nth(1), rawBody = sourceNode(bodyId);
        await expect(body).toHaveCSS('font-size',`${rawBody.fontSize}px`);
        await expect(body).toHaveCSS('line-height',`${rawBody.lineHeight.value}px`);
        await expect(body).toHaveCSS('color','rgb(73, 69, 83)');
        await expect(body).toContainText('测试正文');
      }
      for (const key of ['top','search','bell']) {
        const box = (await page.getByTestId(`community-control-${key}`).boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
      }
      if (moved) await setState(page,false);
    }
  }
});

test('community surface border preserves original absolute author time and body viewport origins', async ({page}) => {
  await prepare(page);
  for (const moved of [false,true]) {
    if (moved) await setState(page,true);
    const frame = moved ? '825:6452' : '168:6358';
    for (const [key, surfaceId, authorId, timeId, bodyId] of moved
      ? [['primary','825:6489','825:6511','825:6513','825:6514'],['standard','825:6530','825:6550','825:6552','825:6553']]
      : [['primary','270:24544','270:24549','270:24551','270:24552'],['standard','270:24568','270:24573','270:24575','270:24576']]) {
      const card = page.getByTestId(`community-source-card-${key}`), actualCard = (await card.boundingBox())!, rawCard = sourceBox(frame,surfaceId);
      for (const [testID,id] of [['community-card-author',authorId],['community-card-time',timeId],['community-card-body',bodyId]]) {
        const actual = (await card.getByTestId(testID).boundingBox())!, raw = sourceBox(frame,id);
        // Chromium quantizes layout to 1/64px; still catch the original 1px shift.
        expect(actual.x - actualCard.x).toBeCloseTo(raw.x - rawCard.x,1);
        expect(actual.y - actualCard.y).toBeCloseTo(raw.y - rawCard.y,1);
      }
    }
  }
});

test('community header uses original PingFang Medium with its 22px source text frame', async ({page}) => {
  await prepare(page);
  const header = page.getByText('广场',{exact:true}), raw = sourceNode('825:5875');
  await expect(header).toHaveCSS('font-family', /PingFang SC/);
  await expect(header).toHaveCSS('font-weight','500');
  await expect(header).toHaveCSS('font-size',`${raw.fontSize}px`);
  await expect(header).toHaveCSS('line-height',`${raw.size.y}px`);
  await expect(header).toHaveCSS('color','rgb(73, 74, 100)');
});
