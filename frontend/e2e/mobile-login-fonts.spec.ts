import {expect, test} from '@playwright/test';
import {sourceBox, sourceNode} from '../tests/figmaSource';
import {expectNoHorizontalOverflow, expectTouchTarget} from './sourceAssertions';

test('login labels use loaded effective source font faces including composed privacy and register spans', async ({page}) => {
  for (const width of [375,320]) {
    await page.setViewportSize({width,height:812});
    await page.goto('/login');
    const labels = [
      ['点击即表示同意','119:76694','AlibabaPuHuiTiRegularL3'],
      ['《隐私协议》','119:76694','AlibabaPuHuiTiRegularL3'],
      ['记住我','119:76697','AlibabaPuHuiTiRegularL3'],
      ['忘记密码？','119:76709','AlibabaPuHuiTiRegularL3'],
      ['其他登录方式','119:76712','AlibabaPuHuiTiRegularL3'],
      ['还没有账号？','119:76729','AlibabaPuHuiTiRegularL3'],
      ['立即注册','119:76729','AlibabaPuHuiTiRegularL3'],
      ['立即登录','119:76699','AlibabaPuHuiTiSemiBold'],
    ];
    for (const [text,id,family] of labels) {
      const raw = sourceNode(id), characters: string = raw.textData.characters;
      const overrides = new Map(raw.textData.styleOverrideTable?.map((style: any) => [style.styleID,style]) ?? []);
      const start = characters.indexOf(text);
      for (let index=start; index<start+text.length; index++) {
        const effective = overrides.get(raw.textData.characterStyleIDs?.[index]) as {fontName?: {style: string}} | undefined;
        expect((effective?.fontName ?? raw.fontName).style).toBe(family === 'AlibabaPuHuiTiSemiBold' ? '75 SemiBold' : '55 Regular L3');
      }
      const label = page.getByText(text,{exact:true});
      await expect(label).toHaveCSS('font-family',family);
      await expect(label).toHaveCSS('font-size',`${raw.fontSize}px`);
      expect(await label.evaluate((node, fontFamily) => {
        const size = getComputedStyle(node).fontSize;
        let loaded = false;
        document.fonts.forEach(face => { if (face.family.replaceAll('"','') === fontFamily && face.status === 'loaded') loaded = true; });
        return document.fonts.check(`${size} "${fontFamily}"`) && loaded;
      },family)).toBe(true);
    }
    await expect(page.getByText('《隐私协议》',{exact:true})).toHaveCSS('text-decoration-line','underline');
    await expect(page.getByText('还没有账号？',{exact:true})).toHaveCSS('color','rgb(180, 180, 180)');
    await expect(page.getByText('立即注册',{exact:true})).toHaveCSS('color','rgb(124, 98, 255)');
    if (width === 375) {
      for (const [text,id] of [['点击即表示同意《隐私协议》','119:76694'],['记住我','119:76697'],['其他登录方式','119:76712'],['还没有账号？','119:76729']]) {
        const actual = (await page.getByText(text,{exact:true}).boundingBox())!, raw = sourceBox('119:76618',id);
        expect(actual.x).toBeCloseTo(raw.x,1);
        expect(actual.y).toBeCloseTo(raw.y,1);
      }
    }
    for (const id of ['login-privacy','login-remember','login-submit','login-register']) await expectTouchTarget(page.getByTestId(id));
    await expect(page.getByTestId('login-account')).toHaveCSS('font-size','11px');
    await expect(page.getByTestId('login-account')).toHaveCSS('font-family',/AlibabaPuHuiTiLight/);
    await expectNoHorizontalOverflow(page);
  }
});
