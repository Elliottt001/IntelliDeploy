#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {runAcceptance} from './run-native-acceptance.mjs';
const arg=name=>process.argv[process.argv.indexOf(name)+1];
const device=arg('--device'),output=resolve(arg('--output')),runRoot=process.env.MOBILE_RUN_ROOT;
function adb(args){const r=spawnSync('adb',['-s',device,...args],{encoding:'utf8'});if(r.status!==0)throw Error('Stability device command failed');return r.stdout;}
if(!/^emulator-\d+$/.test(device)||adb(['emu','avd','name']).trim().split('\n')[0].trim()!=='intellideploy_mobile_remaining')throw Error('Dedicated AVD required');
await mkdir(output,{recursive:true,mode:0o700});
let startedAt=new Date().toISOString(),started=Date.now();const cycles=[],memory=[];let backgrounds=0,restarted=false,status='FAIL';
try{
 await runAcceptance({device,output:resolve(output,'auth'),runRoot,flow:resolve('frontend/.maestro/mobile-remaining-auth.yaml')});
 startedAt=new Date().toISOString();started=Date.now();
 while(Date.now()-started<1200000){
  const elapsed=(Date.now()-started)/1000;
  if(backgrounds<5&&elapsed>=(backgrounds+1)*190){
   adb(['shell','input','keyevent','KEYCODE_HOME']);await new Promise(resolve=>setTimeout(resolve,3000));
   adb(['shell','am','start','-n','cn.elliotttzhang.intellideploy/.MainActivity']);backgrounds++;
  }
  if(!restarted&&elapsed>=600){adb(['shell','am','force-stop','cn.elliotttzhang.intellideploy']);adb(['shell','am','start','-n','cn.elliotttzhang.intellideploy/.MainActivity']);restarted=true;}
  const cycle=await runAcceptance({device,output:resolve(output,'cycle-'+(cycles.length+1)),runRoot,flow:resolve('frontend/.maestro/mobile-remaining-stability-cycle.yaml')});
  cycles.push(cycle);
  const info=adb(['shell','dumpsys','meminfo','cn.elliotttzhang.intellideploy']);
  const pss=info.match(/TOTAL PSS:\s+(\d+)/)?.[1]??info.match(/TOTAL\s+(\d+)/)?.[1];memory.push({elapsedSeconds:(Date.now()-started)/1000,totalPssKiB:pss?Number(pss):null});
  await writeFile(resolve(output,'progress.json'),JSON.stringify({startedAt,cycles:cycles.length,backgrounds,restarted,memory},null,2)+'\n');
  console.log(JSON.stringify({cycle:cycles.length,elapsedSeconds:Math.round((Date.now()-started)/1000),backgrounds,restarted}));
 }
 status=backgrounds===5&&restarted?'PASS':'FAIL';
}catch{console.error('Native stability failed; inspect private cycle output');}
const result={schema:1,status,device,startedAt,finishedAt:new Date().toISOString(),elapsedSeconds:(Date.now()-started)/1000,cycles:cycles.length,backgrounds,restarted,memory,dataMode:'controlled-job-fixture-real-api',displayFrames:'SEPARATE_MEASUREMENT'};
await writeFile(resolve(output,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status,cycles:cycles.length,backgrounds,restarted,elapsedSeconds:result.elapsedSeconds}));process.exitCode=status==='PASS'?0:1;
