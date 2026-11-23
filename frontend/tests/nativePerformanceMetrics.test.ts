import {expect,test} from 'vitest';
import {compileScenarioInput, loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';
import {summarizeDisplayedFrames,summarizeCaptureEvents,parseSurfaceFlingerLatency} from '../scripts/native-performance-metrics.mjs';
const identity={device:'synthetic-device',build:'synthetic-build',refreshHz:60,source:'android-frame-timeline',tool:'synthetic-unit-test',traceHash:'a'.repeat(64)};
const frames=()=>Array.from({length:721},(_,i)=>({presentedAtMs:i*1000/60}));

test.each(['android','ios'])('native decision on %s refuses atomic input without a calibrated round overlay',platform=>{
 const scenario=loadScenarioRegistry().scenarios.find((row:{name:string})=>row.name==='native-decision');
 expect(compileScenarioInput({scenario,appId:'example.offline',platform})).toMatchObject({status:'NOT_RUN',flow:null,commands:[]});
});
test('a full synthetic 60Hz trace passes arithmetic only',()=>expect(summarizeDisplayedFrames(frames(),identity)).toMatchObject({status:'PASS',fps:60,samples:721}));
test('capture cadence cannot become display FPS',()=>expect(summarizeDisplayedFrames(frames(),{...identity,source:'capture-callback'})).toMatchObject({status:'NOT_RUN',fps:null}));
test('missing events remain not run',()=>expect(summarizeDisplayedFrames([],identity).status).toBe('NOT_RUN'));
test('a trace with lost sequences cannot pass frame acceptance',()=>{
 expect(summarizeDisplayedFrames(frames(),{...identity,dataLossStats:[{name:'traced_buf_incremental_sequences_dropped',value:1}]})).toMatchObject({status:'NOT_RUN',fps:null});
});
test('a displayed hitch fails unchanged limits',()=>{
 const events=frames().map((event,i)=>({presentedAtMs:event.presentedAtMs+(i>=360?120:0)}));
 expect(summarizeDisplayedFrames(events,identity)).toMatchObject({status:'FAIL'});
 expect(summarizeDisplayedFrames(events,identity).maxIntervalMs).toBeGreaterThanOrEqual(100);
});
test('short traces cannot claim acceptance',()=>expect(summarizeDisplayedFrames(frames().slice(0,100),identity).status).toBe('NOT_RUN'));
test.each([NaN,Infinity,-1])('invalid timestamp %s rejects calculation',value=>expect(()=>summarizeDisplayedFrames([{presentedAtMs:0},{presentedAtMs:value}],identity)).toThrow());
test('unordered or duplicate events reject calculation',()=>expect(()=>summarizeDisplayedFrames([{presentedAtMs:10},{presentedAtMs:10}],identity)).toThrow());
test('missing provenance cannot claim display PASS',()=>expect(summarizeDisplayedFrames(frames(),{source:'android-frame-timeline'}).status).toBe('NOT_RUN'));
test('capture counts distinguish RAF and lifetime metrics',()=>{
 expect(summarizeCaptureEvents([{type:'raf-requested',liveResources:0}])).toMatchObject({rafRequested:1,captures:0,published:0});
 expect(summarizeCaptureEvents([{type:'capture-started'},{type:'capture-discarded',durationMs:20,liveResources:2},{type:'capture-published',durationMs:10,liveResources:1}])).toMatchObject({captures:1,discarded:1,published:1,p95DurationMs:20,liveResources:1,peakLiveResources:2});
});
test('SurfaceFlinger uses actual presentation fences and rejects invalid rows',()=>{
 const parsed=parseSurfaceFlingerLatency('16666666\n0 0 0\n1 9223372036854775807 1\n1000000 2000000 1500000\n3000000 4000000 3500000\n');
 expect(parsed.refreshHz).toBeCloseTo(60,3);expect(parsed.events).toEqual([{presentedAtMs:2},{presentedAtMs:4}]);
 expect(()=>parseSurfaceFlingerLatency('16666666\n1 nope 3')).toThrow();
 expect(parseSurfaceFlingerLatency('16666666\n').events).toEqual([]);
 expect(summarizeDisplayedFrames(frames(),{...identity,source:'android-surfaceflinger-presented'}).status).toBe('PASS');
});
