import { expect, test, vi } from 'vitest';

import { createNativeSceneController } from '../components/mobile/glass/nativeSceneController';

test('late UI composition from an old generation disposes without publishing', () => {
  const jobs: Array<() => void> = [];
  const disposed: string[] = [];
  const published: string[] = [];
  const controller = createNativeSceneController<any, any>({
    image: { value: null },
    program: { width: 1, height: 1, dpr: 1 },
    schedule: job => jobs.push(job),
    compose: (_program, backdrops) => ({ id: backdrops[0].id, dispose: () => disposed.push(backdrops[0].id) }),
    onPublish: image => published.push(image.id),
  });

  controller.update([{ id: 'old' }], 1);
  controller.update([{ id: 'new' }], 2);
  jobs[0]();
  jobs[1]();

  expect(disposed).toEqual(['old']);
  expect(published).toEqual(['new']);
  controller.dispose();
  jobs[2]();
  expect(disposed).toEqual(['old', 'new']);
});

test('controller queues composition and never invokes it synchronously from update', () => {
  const jobs: Array<() => void> = [];
  const compose = vi.fn(() => ({ dispose() {} }));
  const controller = createNativeSceneController<any, any>({
    image: { value: null }, program: { width: 1, height: 1, dpr: 1 },
    schedule: job => jobs.push(job), compose,
  });
  controller.update([], 1);
  expect(compose).not.toHaveBeenCalled();
  jobs[0]();
  expect(compose).toHaveBeenCalledTimes(1);
});

test('repeated publications dispose the replaced image and teardown releases the final image', () => {
  const jobs: Array<() => void> = [];
  const disposed: string[] = [];
  const controller = createNativeSceneController<any, any>({
    image: { value: null }, program: { width: 1, height: 1, dpr: 1 },
    schedule: job => jobs.push(job),
    compose: (_program, backdrops) => ({ id: backdrops[0].id, dispose: () => disposed.push(backdrops[0].id) }),
  });

  controller.update([{ id: 'first' }], 1);
  jobs.shift()!();
  controller.update([{ id: 'second' }], 2);
  jobs.shift()!();
  expect(disposed).toEqual(['first']);

  controller.dispose();
  jobs.shift()!();
  expect(disposed).toEqual(['first', 'second']);
  expect(controller.image.value).toBeNull();
});

test('diagnostic publication uses a transferable copy without replacing the rendered image', () => {
  const jobs: Array<() => void> = [];
  const disposed: string[] = [];
  const published: string[] = [];
  const rendered = { id: 'gpu', dispose: () => disposed.push('gpu') };
  const controller = createNativeSceneController({
    image: { value: null },
    program: { width: 1, height: 1, dpr: 1 },
    schedule: job => jobs.push(job),
    compose: () => rendered,
    copyForPublish: image => ({ id: `${image.id}-cpu`, dispose: () => disposed.push('cpu') }),
    onPublish: image => {
      published.push(image.id);
      image.dispose();
    },
  });

  controller.update([], 1);
  jobs.shift()!();

  expect(controller.image.value).toBe(rendered);
  expect(published).toEqual(['gpu-cpu']);
  expect(disposed).toEqual(['cpu']);
});
