#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {redact} from './run-native-acceptance.mjs';
async function main(){
const argument=name=>{const at=process.argv.indexOf(name);if(at<0||!process.argv[at+1])throw Error('Missing '+name);return process.argv[at+1];};
const device=argument('--device'),output=resolve(argument('--output')),runRoot=resolve(process.env.MOBILE_RUN_ROOT??argument('--run-root'));
if(!/^[A-Fa-f0-9-]{36}$/.test(device))throw Error('Invalid simulator ID');
const privatePath=resolve(runRoot,'credentials.json');if((await stat(privatePath)).mode&0o077)throw Error('Credentials must be private');
const credentials=JSON.parse(await readFile(privatePath,'utf8'));
await mkdir(output,{recursive:true,mode:0o700});
const env={...process.env,TEST_RUNNER_MAESTRO_USERNAME:credentials.username,TEST_RUNNER_MAESTRO_PASSWORD:credentials.password,TEST_RUNNER_MAESTRO_APP_ID:credentials.appId};
const args=['-workspace','frontend/ios/IntelliDeploy.xcworkspace','-scheme','MobileAcceptance','-configuration','Release','-destination','id='+device,'-derivedDataPath','frontend/.mobile-remaining-derived','-resultBundlePath',resolve(output,'result.xcresult'),'test'];
const selected=process.argv.indexOf('--only');if(selected>=0)args.push('-only-testing:MobileAcceptance/MobileAcceptanceTests/'+process.argv[selected+1]);
let log='',statusWrite=Promise.resolve();const startedAt=new Date().toISOString();const child=spawn('xcodebuild',args,{env,stdio:['ignore','pipe','pipe']});
function receive(value){log+=value;const safe=redact(log,credentials).split('\n').filter(line=>/NATIVE_STABILITY|Test Case|error:/.test(line)).slice(-8).join('\n');statusWrite=statusWrite.then(()=>writeFile(resolve(output,'live-status.log'),safe,{mode:0o600}));}
child.stdout.on('data',receive);child.stderr.on('data',receive);
const code=await new Promise((accept,reject)=>{child.once('error',reject);child.once('close',accept)});
await statusWrite;
await writeFile(resolve(output,'xctest.log'),redact(log,credentials),{mode:0o600});
const result={schema:1,driver:'official-XCTest',device,startedAt,finishedAt:new Date().toISOString(),exitCode:code,status:code===0?'PASS':'FAIL',dataMode:'controlled-job-fixture-real-api'};
await writeFile(resolve(output,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));process.exitCode=code===0?0:1;

}
try{await main();}catch{console.error("Official XCTest acceptance failed; inspect private run output");process.exitCode=1;}
