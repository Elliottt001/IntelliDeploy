import {expect,test} from 'vitest';
import {summarizeMotionPresentedFrames} from '../scripts/native-performance-metrics.mjs';
const identity={source:'android-frame-timeline',device:'owned',build:'revision',tool:'Perfetto',refreshHz:60,traceHash:'a'.repeat(64)};
test('uses real presentation intervals inside motion windows and does not count idle gaps',()=>{
 const windows=[{startMs:0,endMs:6000},{startMs:10000,endMs:16000}];
 const events=windows.flatMap(w=>Array.from({length:361},(_,i)=>({presentedAtMs:w.startMs+i*1000/60})));
 expect(summarizeMotionPresentedFrames(events,windows,identity)).toMatchObject({status:'PASS',fps:60,activeDurationMs:12000,motionWindows:2});
 expect(summarizeMotionPresentedFrames(events,[],identity).status).toBe('NOT_RUN');
});
test('rejects inadequate dynamic sampling, clock mismatches, and absent frames during demanded motion',()=>{
 expect(summarizeMotionPresentedFrames([{presentedAtMs:500},{presentedAtMs:1000}],[{startMs:0,endMs:1000}],identity).status).toBe('NOT_RUN');
 const events=Array.from({length:721},(_,i)=>({presentedAtMs:i*1000/60}));
 expect(summarizeMotionPresentedFrames(events,[{startMs:0,endMs:6000},{startMs:6000,endMs:12000},{startMs:13000,endMs:15000}],identity)).toMatchObject({status:'FAIL',emptyMotionWindows:1});
 expect(()=>summarizeMotionPresentedFrames(events,[{startMs:100,endMs:10}],identity)).toThrow();
});
test('ten seconds of activity cannot substitute for ten seconds of actual presented intervals',()=>{
 const windows=[{startMs:0,endMs:6000},{startMs:10000,endMs:16000}];
 const events=windows.flatMap(w=>Array.from({length:271},(_,i)=>({presentedAtMs:w.startMs+1500+i*1000/60})));
 expect(summarizeMotionPresentedFrames(events,windows,identity)).toMatchObject({status:'NOT_RUN',fps:null});
});
