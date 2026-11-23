import {expect,test} from 'vitest';
import {compareHomeCardRounds} from '../scripts/home-card-frame-comparison.mjs';
const hash='a'.repeat(64);
function rounds(phase:'before'|'after'){
 return [1,2,3].map(round=>({phase,round,driverExitCode:0,
  identity:{device:'emulator-5580',configuration:'Debug',nativeApkSha256:hash,inputSha256:hash,warmupInputSha256:hash,configSha256:hash,viewport:{width:320,height:640},density:160,refreshHz:60,sourceUnchangedAfterCapture:true,bundleUnchangedAfterCapture:true,runtimeSourceVerified:true,runtimeUsesStableHomeCards:phase==='after',dataLossStats:[]},
  motion:{report:{status:'PASS',fps:58,p95IntervalMs:21,maxIntervalMs:40,maxFirstFrameLatencyMs:20,sampledDurationMs:12000,emptyMotionWindows:0,undersampledMotionWindows:0}},traceBytes:1000}));
}
test('requires every after round to meet real presentation thresholds',()=>{
 const before=rounds('before'),after=rounds('after');
 expect(compareHomeCardRounds(before,after).afterStatus).toBe('PASS');
 after[1].motion.report.fps=54;
 expect(compareHomeCardRounds(before,after).afterStatus).toBe('FAIL');
});
test('keeps missing before activity separate from after performance',()=>{
 const before=rounds('before');Object.assign(before[0].motion.report,{status:'NOT_RUN',sampledDurationMs:0});
 const result=compareHomeCardRounds(before,rounds('after'));
 expect(result.afterStatus).toBe('PASS');expect(result.quantitativeComparison).toBe('INCOMPLETE');
});
test.each(['runtimeSourceVerified','sourceUnchangedAfterCapture','bundleUnchangedAfterCapture'])('rejects invalid %s provenance',field=>{
 const after=rounds('after');(after[1].identity as any)[field]=false;
 expect(compareHomeCardRounds(rounds('before'),after).afterStatus).toBe('FAIL');
});
test('rejects changed warmup, missing rounds, empty trace and driver failure',()=>{
 const after=rounds('after');after[0].identity.warmupInputSha256='b'.repeat(64);
 expect(compareHomeCardRounds(rounds('before'),after).afterStatus).toBe('FAIL');
 expect(compareHomeCardRounds(rounds('before'),rounds('after').slice(1)).afterStatus).toBe('FAIL');
 const empty=rounds('after');empty[0].traceBytes=0;
 expect(compareHomeCardRounds(rounds('before'),empty).afterStatus).toBe('FAIL');
 const failed=rounds('after');failed[0].driverExitCode=1;
 expect(compareHomeCardRounds(rounds('before'),failed).afterStatus).toBe('FAIL');
});
