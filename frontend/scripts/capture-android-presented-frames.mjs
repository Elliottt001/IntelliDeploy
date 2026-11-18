#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parseSurfaceFlingerLatency,summarizeDisplayedFrames} from './native-performance-metrics.mjs';
const argument=name=>{const at=process.argv.indexOf(name);if(at<0||!process.argv[at+1])throw Error('Missing '+name);return process.argv[at+1];};
const device=argument('--device'),output=resolve(argument('--output'));
if(!/^emulator-\d+$/.test(device))throw Error('Explicit emulator serial required');
function adb(args){const r=spawnSync('adb',['-s',device,...args],{encoding:'utf8'});if(r.status!==0)throw Error('ADB frame capture failed');return r.stdout;}
const avd=adb(['emu','avd','name']).trim().split('\n')[0].trim();if(avd!=='intellideploy_mobile_remaining')throw Error('Dedicated AVD required');
const layers=adb(['shell','dumpsys','SurfaceFlinger','--list']).split('\n');
const pattern=/^RequestedLayerState\{(cn\.elliotttzhang\.intellideploy\/cn\.elliotttzhang\.intellideploy\.MainActivity#[0-9]+) parentId=/;
const layer=layers.map(line=>line.match(pattern)?.[1]).find(Boolean);
if(!layer)throw Error('App display layer is not available');
await mkdir(output,{recursive:true});
const started=Date.now(),raw=[],events=new Map();let refreshHz=null,windowFence=0;
console.log(JSON.stringify({status:"CAPTURING",device,layer}));
while(Date.now()-started<24000){
 const text=adb(['shell',`dumpsys SurfaceFlinger --latency '${layer}'`]);
 const parsed=parseSurfaceFlingerLatency(text);refreshHz=parsed.refreshHz;if(!raw.length)windowFence=Math.max(0,...parsed.events.map(event=>event.presentedAtMs));raw.push({collectedAt:new Date().toISOString(),layer,text});
 for(const event of parsed.events)events.set(event.presentedAtMs,event);
 await new Promise(resolve=>setTimeout(resolve,400));
}
const rawBytes=Buffer.from(JSON.stringify({schema:1,device,avd,layer,raw},null,2)+'\n');
const traceHash=createHash('sha256').update(rawBytes).digest('hex');
const build=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim();
const normalized={schema:1,traceFile:'surface-fences.json',identity:{device,build,refreshHz,source:'android-surfaceflinger-presented',tool:'adb dumpsys SurfaceFlinger actualPresentTime',traceHash},events:[...events.values()].filter(event=>event.presentedAtMs>windowFence).sort((a,b)=>a.presentedAtMs-b.presentedAtMs)};
await writeFile(resolve(output,'surface-fences.json'),rawBytes);await writeFile(resolve(output,'frames.json'),JSON.stringify(normalized,null,2)+'\n');
const result=summarizeDisplayedFrames(normalized.events,normalized.identity);await writeFile(resolve(output,'display-report.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
