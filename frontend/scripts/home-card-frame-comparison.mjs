import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const equalFields=['device','configuration','nativeApkSha256','inputSha256','warmupInputSha256','configSha256','viewport','density','refreshHz'];
export function compareHomeCardRounds(before,after){
 const errors=[];const ref=after[0]?.identity;
 const validate=(rows,phase)=>{
  const local=[];
  if(rows.length!==3||new Set(rows.map(r=>r.round)).size!==3||![1,2,3].every(n=>rows.some(r=>r.round===n)))local.push('Missing or duplicate '+phase+' rounds');
  for(const row of rows){
   const id=row.identity??{},report=row.motion?.report;
   if(row.phase!==phase||row.driverExitCode!==0||!(row.traceBytes>0))local.push(phase+' '+row.round+': invalid driver/trace');
   if(!id.runtimeSourceVerified||!id.sourceUnchangedAfterCapture||!id.bundleUnchangedAfterCapture||id.runtimeUsesStableHomeCards!==(phase==='after')||id.dataLossStats?.length)local.push(phase+' '+row.round+': invalid provenance');
   if(equalFields.some(k=>id[k]===undefined||JSON.stringify(id[k])!==JSON.stringify(ref?.[k])))local.push(phase+' '+row.round+': incomparable identity');
   if(!report)local.push(phase+' '+row.round+': missing motion report');
  }
  return local;
 };
 const afterErrors=validate(after,'after'),beforeErrors=validate(before,'before');errors.push(...beforeErrors,...afterErrors);
 const validReport=r=>r?.status==='PASS'&&r.fps>=55&&r.p95IntervalMs<=33.4&&r.maxIntervalMs<100&&r.maxFirstFrameLatencyMs<100&&r.sampledDurationMs>=10000&&r.emptyMotionWindows===0&&r.undersampledMotionWindows===0;
 const afterStatus=afterErrors.length?'FAIL':after.some(r=>r.motion?.report?.status==='NOT_RUN')?'NOT_RUN':after.every(r=>validReport(r.motion.report))?'PASS':'FAIL';
 const quantitativeComparison=errors.length?'FAIL':before.some(r=>r.motion?.report?.status==='NOT_RUN'||!(r.motion?.report?.sampledDurationMs>=10000))?'INCOMPLETE':'PASS';
 return {schema:1,afterStatus,quantitativeComparison,errors,before:before.map(r=>({round:r.round,...r.motion?.report})),after:after.map(r=>({round:r.round,...r.motion?.report}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const arg=name=>process.argv[process.argv.indexOf(name)+1];
 const read=async phase=>Promise.all([1,2,3].map(async n=>JSON.parse(await readFile(resolve(arg('--'+phase),'round-'+n,'manifest.json'),'utf8'))));
 const result=compareHomeCardRounds(await read('before'),await read('after'));
 await writeFile(resolve(arg('--output')),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({afterStatus:result.afterStatus,quantitativeComparison:result.quantitativeComparison,errors:result.errors}));process.exitCode=result.afterStatus==='PASS'?0:1;
}
