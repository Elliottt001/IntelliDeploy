import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {afterEach,expect,test} from 'vitest';
import {readCapabilityEvidence} from '../scripts/capability-evidence.mjs';
const directories:string[]=[];
afterEach(async()=>{await Promise.all(directories.splice(0).map(p=>rm(p,{recursive:true,force:true})));});
async function file(value:unknown){
 const dir=await mkdtemp(join(tmpdir(),'mobile-capability-'));directories.push(dir);
 const path=join(dir,'snapshot.json');await writeFile(path,JSON.stringify(value));return path;
}
const valid=()=>({schema:1,sourceSha256:'a'.repeat(64),gitCommit:'b'.repeat(40),
 collectedAt:'2026-11-18T00:00:00Z',environment:'historical',dataMode:'readonly-api-snapshot',
 getResults:[{path:'/auth/me',status:401},{path:'/api/apps/app',status:500}]});
test('missing capability inputs do not discard completed source measurements',async()=>{
 expect(await readCapabilityEvidence()).toMatchObject({status:'NOT_RUN',path:null,snapshot:null});
 expect(await readCapabilityEvidence('/nonexistent/mobile-capability.json')).toMatchObject({status:'NOT_RUN',path:'/nonexistent/mobile-capability.json',reason:'missing snapshot'});
});
test('chosen historical failures retain their actual statuses and file hash',async()=>{
 const input=valid(),path=await file(input),result=await readCapabilityEvidence(path);
 expect(result.status).toBe('COLLECTED');expect(result.historical).toBe(true);
 expect(result.sha256).toBe(createHash('sha256').update(JSON.stringify(input)).digest('hex'));
 expect(result.snapshot.getResults).toEqual([{path:'/auth/me',status:401},{path:'/api/apps/app',status:500}]);
});
test('capability inputs reject secrets, invalid metadata, and query-bearing URLs',async()=>{
 for(const input of [{...valid(),access_token:'private'},{...valid(),sourceSha256:'mixed-source'},
  {...valid(),collectedAt:'yesterday'},{...valid(),getResults:[{path:'/api/apps?token=secret',status:200}]},
  {...valid(),getResults:[{path:'/api/apps',status:200,body:'private prompt'}]},
  {...valid(),environment:'production'},{...valid(),getResults:[{path:'/api/apps',status:999}]}]){
  await expect(readCapabilityEvidence(await file(input))).rejects.toThrow(/capability/i);
 }
});
test('invalid JSON and mixed design versions never become collected evidence',async()=>{
 const path=await file(valid());await writeFile(path,'broken');
 await expect(readCapabilityEvidence(path)).rejects.toThrow();
 await expect(readCapabilityEvidence(await file(valid()),'c'.repeat(64))).rejects.toThrow(/source/i);
});
test('malformed capability errors do not echo file contents into diagnostics',async()=>{
 const path=await file(valid());await writeFile(path,'DO_NOT_LOG_PRIVATE_PAYLOAD');
 const error=await readCapabilityEvidence(path).then(()=>null,error=>error as Error);
 expect(error).toBeInstanceOf(Error);expect(error!.message).not.toContain('DO_NOT_LOG');
});
