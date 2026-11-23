import {afterEach,describe,expect,test,vi} from 'vitest';
import {buildInvocation,redact,runAcceptance} from '../scripts/run-native-acceptance.mjs';
import {mkdtemp,writeFile,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';

const launchBoundary=vi.hoisted(()=>({afterMkdir:null as null|((path: unknown)=>void),onSpawn:null as null|(()=>never)}));
vi.mock('node:fs/promises',async importOriginal=>{
 const actual=await importOriginal<typeof import('node:fs/promises')>();
 return {...actual,mkdir:async(...args: Parameters<typeof actual.mkdir>)=>{
  const result=await actual.mkdir(...args);launchBoundary.afterMkdir?.(args[0]);return result;
 }};
});
vi.mock('node:child_process',async importOriginal=>{
 const actual=await importOriginal<typeof import('node:child_process')>();
 return {...actual,spawn:(...args: Parameters<typeof actual.spawn>)=>{
  if(launchBoundary.onSpawn)return launchBoundary.onSpawn();return actual.spawn(...args);
 }};
});
afterEach(()=>{launchBoundary.afterMkdir=null;launchBoundary.onSpawn=null;});
describe('native acceptance credentials',()=>{
 const credentials={username:'private-account',password:'private-password',appId:'app-one',jobId:'job-one'};
 test('credentials are only passed in the child environment',()=>{
  const result=buildInvocation({device:'emulator-5580',flow:'/tmp/flow.yaml',output:'/tmp/output',credentials,environment:{PATH:'/bin',NODE_ENV:'test'}});
  expect(result.args.join(' ')).not.toContain(credentials.password);
  expect(result.env.MAESTRO_PASSWORD).toBe(credentials.password);
  expect(result.env.MAESTRO_APP_ID).toBe(credentials.appId);
  expect(redact('failed '+credentials.password+' '+credentials.username,credentials)).toBe('failed [REDACTED] [REDACTED]');
  expect(redact("    t=1 Type 'private-pass...' into SecureTextField",credentials)).toBe('    t=1 Type [REDACTED]');
 });
 test.each(['','--help','a\n'])('rejects invalid device %j',device=>expect(()=>buildInvocation({device,flow:'/tmp/a.yaml',output:'/tmp/out',credentials})).toThrow());
 test('rejects invalid flows and missing credentials',()=>{
  expect(()=>buildInvocation({device:'emulator-5580',flow:'--bad',output:'/tmp/out',credentials})).toThrow();
  expect(()=>buildInvocation({device:'emulator-5580',flow:'/tmp/a.yaml',output:'/tmp/out',credentials:{}})).toThrow();
 });
});
test('a failed child creates a failed result and redacts its output',async()=>{
 const root=await mkdtemp(join(tmpdir(),'native-runner-'));
 const flow=join(root,'flow.yaml'),program=join(root,'maestro');
 await writeFile(flow,'appId: test\n---\n- launchApp\n');
 await writeFile(join(root,'credentials.json'),JSON.stringify({username:'private-user',password:'private-password'}),{mode:0o600});
 await writeFile(program,'#!/bin/sh\nprintf "%s" "$MAESTRO_PASSWORD"\nprintf "%s" "$MAESTRO_PASSWORD" > "'+join(root,'output','details.xml')+'"\nexit 7\n',{mode:0o700});
 const output=join(root,'output');await mkdir(output);
 await expect(runAcceptance({device:'emulator-5580',flow,output,runRoot:root,maestro:program})).rejects.toThrow('Native flow failed');
 expect(await readFile(join(output,'runner.log'),'utf8')).toBe('[REDACTED]');
 expect(await readFile(join(output,'details.xml'),'utf8')).toBe('[REDACTED]');
 expect(JSON.parse(await readFile(join(output,'runner-result.json'),'utf8'))).toMatchObject({result:'FAIL',exitCode:7});
});

test('iOS runner refuses an unknown build configuration before starting Xcode', async () => {
 const root=await mkdtemp(join(tmpdir(),'ios-runner-'));
 await writeFile(join(root,'credentials.json'),JSON.stringify({username:'private-user',password:'private-password'}),{mode:0o600});
 const marker=join(root,'xcode-started');
 await writeFile(join(root,'xcodebuild'),`#!/bin/sh\nprintf invoked > '${marker}'\n`,{mode:0o700});
 const result=spawnSync(process.execPath,[join(import.meta.dirname,'../scripts/run-ios-acceptance.mjs'),
  '--device','C472BFF1-AEBB-4463-942C-370C059A046F','--run-root',root,'--output',join(root,'output'),'--configuration','unknown'],
  {env:{...process.env,PATH:root,MOBILE_RUN_ROOT:root},encoding:'utf8'});
 expect(result.status).toBe(1);
 await expect(readFile(marker)).rejects.toThrow();
 expect(result.stdout+result.stderr).not.toContain('private-password');
});

test.each(['input-change','approval-revocation'])('synchronous launch validation rejects %s during runner preparation before any child starts',async change=>{
 const root=await mkdtemp(join(tmpdir(),'native-launch-guard-'));
 const flow=join(root,'flow.yaml'),output=join(root,'output');
 const approved='appId: test\n---\n- {"back":null}\n';
 await writeFile(flow,approved,{mode:0o600});
 await writeFile(join(root,'credentials.json'),JSON.stringify({username:'offline-user',password:'private-password'}),{mode:0o600});
 const approvalPath=join(root,'approval.json');
 await writeFile(approvalPath,JSON.stringify({status:'APPROVED'}),{mode:0o600});
 launchBoundary.afterMkdir=path=>{
  if(path!==output)return;
  if(change==='input-change')writeFileSync(flow,approved+'- {"back":null}\n');
  else writeFileSync(approvalPath,JSON.stringify({status:'REVOKED'}));
 };
 let launches=0;
 launchBoundary.onSpawn=()=>{launches++;throw Error('Offline launch reached');};
 const beforeSpawn=()=>{
  if(readFileSync(flow,'utf8')!==approved||JSON.parse(readFileSync(approvalPath,'utf8')).status!=='APPROVED')throw Error('Input or approval changed');
  return true;
 };
 await expect(runAcceptance({device:'offline-device',flow,output,runRoot:root,maestro:'/never-run-maestro',beforeSpawn})).rejects.toThrow('Input or approval changed');
 expect(launches).toBe(0);
});

test.each(['false','promise'])('runner refuses a %s launch-validation result without starting a child',async result=>{
 const root=await mkdtemp(join(tmpdir(),'native-launch-contract-'));
 const flow=join(root,'flow.yaml'),output=join(root,'output');
 await writeFile(flow,'appId: test\n---\n- {"back":null}\n',{mode:0o600});
 await writeFile(join(root,'credentials.json'),JSON.stringify({username:'offline-user',password:'private-password'}),{mode:0o600});
 let launches=0;
 launchBoundary.onSpawn=()=>{launches++;throw Error('Offline launch reached');};
 const beforeSpawn=()=>result==='false'?false:Promise.resolve(true);
 await expect(runAcceptance({device:'offline-device',flow,output,runRoot:root,maestro:'/never-run-maestro',beforeSpawn})).rejects.toThrow('Launch validation must synchronously return true');
 expect(launches).toBe(0);
});

test('an approved synchronous validation allows the existing local fixture runner and redaction path',async()=>{
 const root=await mkdtemp(join(tmpdir(),'native-launch-approved-'));
 const flow=join(root,'flow.yaml'),output=join(root,'output'),program=join(root,'maestro');
 await writeFile(flow,'appId: test\n---\n- {"back":null}\n',{mode:0o600});
 await writeFile(join(root,'credentials.json'),JSON.stringify({username:'offline-user',password:'private-password'}),{mode:0o600});
 await writeFile(program,'#!/bin/sh\nprintf "%s" "$MAESTRO_PASSWORD"\nexit 0\n',{mode:0o700});
 let validated=false;
 const result=await runAcceptance({device:'offline-device',flow,output,runRoot:root,maestro:program,beforeSpawn:()=>{validated=true;return true;}});
 expect(validated).toBe(true);
 expect(result).toMatchObject({result:'PASS',exitCode:0});
 expect(await readFile(join(output,'runner.log'),'utf8')).toBe('[REDACTED]');
});
