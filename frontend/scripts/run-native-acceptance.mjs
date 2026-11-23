#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {mkdir,readFile,readdir,stat,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';

export function redact(text,credentials){
 text=text.split('\n').map(line=>/\bType ['"`]/.test(line)?line.replace(/\bType .*/,'Type [REDACTED]'):line).join('\n');
 for(const value of Object.values(credentials).filter(value=>typeof value==='string'&&value.length)) text=text.split(value).join('[REDACTED]');
 return text;
}
async function sanitizeArtifacts(directory,credentials){
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const path=resolve(directory,entry.name);
  if(entry.isDirectory()) await sanitizeArtifacts(path,credentials);
  else if(entry.isFile()&&/\.(?:json|xml|html|log|txt)$/.test(entry.name)) await writeFile(path,redact(await readFile(path,'utf8'),credentials),{mode:0o600});
 }
}
export function buildInvocation({device,flow,output,credentials,environment=process.env}){
 if(!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(device??'')||!flow?.startsWith('/')||!flow.endsWith('.yaml')||!output?.startsWith('/')) throw Error('Invalid device, flow or output');
 if(!credentials?.username||!credentials?.password) throw Error('Private credentials missing');
 return {args:['--device',device,'test','--debug-output',output,'--format','JUNIT','--output',resolve(output,'results.xml'),flow],
 env:{...environment,MAESTRO_USERNAME:credentials.username,MAESTRO_PASSWORD:credentials.password,
 MAESTRO_APP_ID:credentials.appId??'',MAESTRO_JOB_ID:credentials.jobId??'',MAESTRO_DELIVERY_APP_ID:credentials.deliveryAppId??'',MAESTRO_OTHER_USERNAME:credentials.otherUsername??'',MAESTRO_OTHER_PASSWORD:credentials.otherPassword??'',MAESTRO_CLI_NO_ANALYTICS:'true'}};
}
/** @param {{device: string, flow: string, output: string, runRoot: string, maestro?: string, beforeSpawn?: () => unknown}} options */
export async function runAcceptance({device,flow,output,runRoot,maestro=process.env.MOBILE_MAESTRO??'maestro',beforeSpawn=undefined}){
 const privatePath=resolve(runRoot,'credentials.json');
 if((await stat(privatePath)).mode&0o077) throw Error('Credentials must have private permissions');
 const credentials=JSON.parse(await readFile(privatePath,'utf8'));
 await stat(flow);await mkdir(output,{recursive:true,mode:0o700});
 const invocation=buildInvocation({device,flow,output,credentials});
 const startedAt=new Date().toISOString();let log='';
 // No await between the caller's final scope check and child creation.
 if(beforeSpawn!==undefined&&(typeof beforeSpawn!=='function'||beforeSpawn()!==true)) throw Error('Launch validation must synchronously return true');
 const child=spawn(maestro,invocation.args,{env:invocation.env,stdio:['ignore','pipe','pipe']});
 // Keep chunks private until complete: a secret may span chunk boundaries.
 child.stdout.on('data',data=>{log+=data});child.stderr.on('data',data=>{log+=data});
 const terminate=()=>child.kill('SIGTERM');process.once('SIGINT',terminate);process.once('SIGTERM',terminate);
 let code;
 try {code=await new Promise((accept,reject)=>{child.once('error',reject);child.once('close',accept)});}
 finally {process.removeListener('SIGINT',terminate);process.removeListener('SIGTERM',terminate);if(child.exitCode===null) child.kill('SIGTERM');}
 await writeFile(resolve(output,'runner.log'),redact(log,credentials),{mode:0o600});
 await sanitizeArtifacts(output,credentials);
 const result={schema:1,device,flow,startedAt,finishedAt:new Date().toISOString(),result:code===0?'PASS':'FAIL',exitCode:code,dataMode:'controlled-job-fixture-real-api'};
 await writeFile(resolve(output,'runner-result.json'),JSON.stringify(result,null,2)+'\n');
 if(code!==0) throw Error('Native flow failed; inspect private run output');
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const argument=name=>{const index=process.argv.indexOf(name);if(index<0||!process.argv[index+1]) throw Error('Missing '+name);return process.argv[index+1]};
 const output=resolve(argument('--output'));
 try{console.log(JSON.stringify(await runAcceptance({device:argument('--device'),flow:resolve(argument('--flow')),output,
 runRoot:process.env.MOBILE_RUN_ROOT??dirname(output)})));}catch{console.error('Native acceptance failed; inspect run output');process.exitCode=1;}
}
