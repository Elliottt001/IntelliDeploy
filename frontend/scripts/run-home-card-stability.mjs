import {mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {runAcceptance} from './run-native-acceptance.mjs';
import {dueHomeCheckpoints} from './home-card-stability-schedule.mjs';
const arg=name=>{const index=process.argv.indexOf(name);if(index<0||!process.argv[index+1])throw Error('Missing '+name);return process.argv[index+1];};
const device=arg('--device'),output=resolve(arg('--output')),runRoot=resolve(arg('--credential-root')),duration=Number(arg('--duration-seconds'));
if(device!=='emulator-5580'||!Number.isFinite(duration)||duration<1200)throw Error('Fixed device and at least 1200 seconds required');
const adb=process.env.MOBILE_ADB??'adb',app='cn.elliotttzhang.intellideploy';
const command=(...args)=>{const result=spawnSync(adb,['-s',device,...args],{encoding:'utf8'});if(result.status!==0)throw Error('Android stability operation failed');return result.stdout;};
await mkdir(output,{mode:0o700,recursive:false});
const started=Date.now(),events=[];let backgrounds=0,restarted=false,cycles=0;
const elapsed=()=>Math.floor((Date.now()-started)/1000);
async function checkpoint(){
 const due=dueHomeCheckpoints(elapsed(),backgrounds,restarted);
 for(let n=0;n<due.backgroundsDue;n++){
  command('shell','input','keyevent','3');await new Promise(resolve=>setTimeout(resolve,3000));command('shell','am','start','-n',app+'/.MainActivity');backgrounds++;
  events.push({type:'background',number:backgrounds,elapsed:elapsed()});
 }
 if(due.restartDue){command('shell','am','force-stop',app);command('shell','am','start','-n',app+'/.MainActivity');restarted=true;events.push({type:'restart',elapsed:elapsed()});}
 await writeFile(resolve(output,'progress.json'),JSON.stringify({elapsed:elapsed(),cycles,backgrounds,restarted,events},null,2));
}
try{
 while(elapsed()<duration){
  await checkpoint();
  await runAcceptance({device,flow:resolve('frontend/.maestro/home-card-stability-cycle.yaml'),output:resolve(output,'cycle-'+cycles),runRoot});
  cycles++;events.push({type:'cycle',number:cycles,elapsed:elapsed()});
  await writeFile(resolve(output,'resource-'+cycles+'.txt'),command('shell','dumpsys','meminfo',app),{mode:0o600});
  console.log(JSON.stringify({elapsed:elapsed(),cycles,backgrounds,restarted}));
 }
 await checkpoint();
 const status=backgrounds===5&&restarted&&cycles>0?'PASS':'FAIL';
 await writeFile(resolve(output,'result.json'),JSON.stringify({status,duration:elapsed(),cycles,backgrounds,restarted,events},null,2));
 process.exitCode=status==='PASS'?0:1;
}catch(error){await writeFile(resolve(output,'result.json'),JSON.stringify({status:'FAIL',error:String(error),duration:elapsed(),cycles,backgrounds,restarted,events},null,2));throw error;}
