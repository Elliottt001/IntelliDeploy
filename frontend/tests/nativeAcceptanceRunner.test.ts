import {describe,expect,test} from 'vitest';
import {buildInvocation,redact,runAcceptance} from '../scripts/run-native-acceptance.mjs';
import {mkdtemp,writeFile,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
