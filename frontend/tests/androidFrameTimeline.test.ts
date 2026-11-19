import {expect,test} from 'vitest';
import {normalizeFrameTimelineRows} from '../scripts/normalize-android-frame-timeline.mjs';

test('uses compositor presentation ends for app-linked frames, deduplicating display tokens',()=>{
 const rows=[{display_frame_token:7,presented_ns:12000000},{display_frame_token:7,presented_ns:12000000},{display_frame_token:8,presented_ns:28000000}];
 expect(normalizeFrameTimelineRows(rows)).toEqual([{presentedAtMs:12},{presentedAtMs:28}]);
 expect(()=>normalizeFrameTimelineRows([{display_frame_token:7,presented_ns:12000000},{display_frame_token:7,presented_ns:14000000}])).toThrow('Conflicting');
 expect(()=>normalizeFrameTimelineRows([{display_frame_token:7,presented_ns:-1}])).toThrow('Invalid');
});
