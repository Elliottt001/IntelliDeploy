import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {summarizeDisplayedFrames,summarizeMotionPresentedFrames} from './native-performance-metrics.mjs';

export function normalizeFrameTimelineRows(rows){
 const frames=new Map();
 for(const row of rows){
  if(!Number.isSafeInteger(row.display_frame_token)||!Number.isSafeInteger(row.presented_ns)||row.presented_ns<0)throw Error('Invalid frame token or presentation timestamp');
  if(frames.has(row.display_frame_token)&&frames.get(row.display_frame_token)!==row.presented_ns)throw Error('Conflicting display presentation timestamps');
  frames.set(row.display_frame_token,row.presented_ns);
 }
 return [...new Set(frames.values())].sort((a,b)=>a-b).map(ns=>({presentedAtMs:ns/1e6}));
}
async function main(){
 const arg=name=>{const at=process.argv.indexOf(name);if(at<0||!process.argv[at+1])throw Error('Missing '+name);return process.argv[at+1];};
 const trace=resolve(arg('--trace')),processor=resolve(arg('--processor')),output=resolve(arg('--output'));
 const manifest=JSON.parse(await readFile(resolve(arg('--identity')),'utf8'));
 // Surface slices end at buffer readiness; the joined SurfaceFlinger display
 // slice ends at actual presentation. Exclude dropped and unfinished frames.
 const query="SELECT DISTINCT d.display_frame_token, d.ts+d.dur AS presented_ns FROM actual_frame_timeline_slice a JOIN actual_frame_timeline_slice d ON a.display_frame_token=d.display_frame_token AND d.surface_frame_token IS NULL WHERE a.layer_name GLOB 'TX - cn.elliotttzhang.intellideploy/*MainActivity*' AND a.present_type IN ('Early Present','On-time Present','Late Present') AND d.present_type IN ('Early Present','On-time Present','Late Present') AND d.dur>=0 ORDER BY presented_ns";
 const result=spawnSync('python3',[processor,'query',trace,query],{encoding:'utf8'});
 if(result.status!==0)throw Error('FrameTimeline query failed');
 const lines=result.stdout.trim().split('\n');
 if(lines.shift()!=='"display_frame_token","presented_ns"')throw Error('Unexpected FrameTimeline schema');
 const rows=lines.filter(Boolean).map(line=>{const [display_frame_token,presented_ns]=line.split(',').map(Number);return {display_frame_token,presented_ns};});
 const health=spawnSync('python3',[processor,'query',trace,"SELECT name,value FROM stats WHERE severity='data_loss' AND value>0"],{encoding:'utf8'});
 if(health.status!==0)throw Error('Trace health query failed');
 const dataLossStats=health.stdout.trim().split('\n').slice(1).filter(Boolean).map(line=>{const [name,value]=line.split(',');return {name:name.replaceAll('"',''),value:Number(value)};});
 const identity={...manifest,source:'android-frame-timeline',tool:'Perfetto actual_frame_timeline_slice joined SurfaceFlinger presentation',dataLossStats,traceHash:createHash('sha256').update(await readFile(trace)).digest('hex')};
 const normalized={schema:1,traceFile:relative(dirname(output),trace),identity,events:normalizeFrameTimelineRows(rows),query};
 const report=summarizeDisplayedFrames(normalized.events,identity);
 let motion=null;
 if(process.argv.includes('--spans')){
  const spanFile=resolve(arg('--spans')),bytes=await readFile(spanFile);
  const queryValue=sql=>{
   const result=spawnSync('python3',[processor,'query',trace,sql],{encoding:'utf8'});
   if(result.status!==0)throw Error('Motion clock query failed');
   return result.stdout.trim().split('\n').slice(1).filter(Boolean).map(line=>line.split(',').map(Number));
  };
  const offsets=queryValue('SELECT ts-clock_value FROM clock_snapshot WHERE clock_id=3').map(row=>row[0]);
  if(!offsets.length||offsets.some(n=>!Number.isFinite(n))||Math.max(...offsets)-Math.min(...offsets)>100000)throw Error('Unverified or discontinuous motion clock alignment');
  const offsetNs=[...offsets].sort((a,b)=>a-b)[Math.floor(offsets.length/2)];
  const [[start,end]]=queryValue('SELECT start_ts,end_ts FROM trace_bounds');
  const windows=[];
  for(const line of bytes.toString().split('\n')){
   const at=line.indexOf('MOBILE_SOURCE_SPAN ');if(at<0)continue;
   const span=JSON.parse(line.slice(at+'MOBILE_SOURCE_SPAN '.length));
   if(span.clock!=='react-native-monotonic'||!/^mobile-source-motion\/\d+:\d+\/\d+:\d+\/\d+$/.test(span.name))continue;
   const startMs=span.startMs+offsetNs/1e6,endMs=span.endMs+offsetNs/1e6;
   if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||endMs<=startMs)throw Error('Invalid native source span');
   if(startMs*1e6>=start&&endMs*1e6<=end)windows.push({name:span.name,startMs,endMs});
  }
  motion={spanFile:relative(dirname(output),spanFile),spanSha256:createHash('sha256').update(bytes).digest('hex'),clockId:3,offsetNs,windows,report:summarizeMotionPresentedFrames(normalized.events,windows,identity)};
 }
 const acceptance={status:'NOT_RUN',reason:'This normalizer verifies presentation timestamps; a whole interaction trace with natural idle periods does not certify a continuous source-motion window or the complete scenario inventory'};
 await writeFile(output,JSON.stringify({...normalized,report,motion,acceptance},null,2)+'\n');
 console.log(JSON.stringify(motion?.report??report));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
