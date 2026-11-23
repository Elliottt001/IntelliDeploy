import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {expect, test} from 'vitest';

const read = (file: string) => readFileSync(resolve(file), 'utf8');
const selectEntry = (platform: string) => {
  const base = 'screens/home/HomeScreen';
  return read([`${base}.${platform}.tsx`, ...(platform === 'web' ? [] : [`${base}.native.tsx`]), `${base}.tsx`].find(existsSync)!);
};

for (const platform of ['ios', 'android']) {
  test(`${platform} home entry only reaches the existing mobile tree`, () => {
    const entry = selectEntry(platform);
    expect(entry).not.toMatch(/components\/web|assets\/images\/feature-|WorkspacePage/);
    expect(entry).toContain('../../features/home/MobileHome');
    expect(read('app/index.tsx')).toContain("from '../screens/home'");
    expect(read('screens/home/index.ts')).toContain("from './HomeScreen'");
    expect(entry).not.toMatch(/remediation-motion-ledger|sourceMotionEvidence/);
  });
}

test('Web preserves marketing, route actions and the configured mobile preview', () => {
  const web = selectEntry('web');
  for (const name of ['Navbar', 'HeroSection', 'StatsSection', 'FeatureSection', 'TestimonialSection', 'PricingSection', 'Footer']) {
    expect(web).toContain(`components/web/${name}`);
  }
  for (const route of ['/chatbot', '/app-gallery', '/billing']) expect(web).toContain(`router.push('${route}')`);
  expect(web).toContain('EXPO_PUBLIC_MOBILE_UI_PREVIEW');
  expect(web).toMatch(/<MobileHome\s*\/>/);
});
