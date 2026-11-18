import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const keys=['schema','sourceSha256','gitCommit','collectedAt','environment','dataMode','getResults'];
const hash=/^[a-f0-9]{64}$/;
function validateCapabilitySnapshot(value){
 const fail=()=>{throw Error('Invalid capability snapshot');};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||Object.keys(value).some(k=>!keys.includes(k)))fail();
 if(value.schema!==1||!hash.test(value.sourceSha256)||!/^[a-f0-9]{40}$/.test(value.gitCommit)
  ||typeof value.collectedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value.collectedAt)||!Number.isFinite(Date.parse(value.collectedAt))
  ||!['historical','controlled-local'].includes(value.environment)||value.dataMode!=='readonly-api-snapshot'
  ||!Array.isArray(value.getResults))fail();
 const paths=new Set();
 for(const row of value.getResults){
  if(!row||typeof row!=='object'||Object.keys(row).length!==2||!Object.hasOwn(row,'path')||!Object.hasOwn(row,'status')
   ||typeof row.path!=='string'||!/^\/(?:api|auth)\/[A-Za-z0-9_/-]+$/.test(row.path)
   ||row.path.includes('//')||paths.has(row.path)||!Number.isInteger(row.status)||row.status<100||row.status>599)fail();
  paths.add(row.path);
 }
}
export async function readCapabilityEvidence(path,expectedSourceHash){
 if(!path)return {status:'NOT_RUN',path:null,sha256:null,historical:false,snapshot:null,reason:'not selected'};
 let bytes;
 try{bytes=await readFile(path);}catch(error){
  if(error.code!=='ENOENT')throw error;
  return {status:'NOT_RUN',path,sha256:null,historical:false,snapshot:null,reason:'missing snapshot'};
 }
 let snapshot;
 try{snapshot=JSON.parse(bytes.toString('utf8'));}catch{throw Error('Invalid capability snapshot JSON');}
 validateCapabilitySnapshot(snapshot);
 if(expectedSourceHash&&snapshot.sourceSha256!==expectedSourceHash)throw Error('Capability source version mismatch');
 return {status:'COLLECTED',path,sha256:createHash('sha256').update(bytes).digest('hex'),
  historical:snapshot.environment==='historical',snapshot};
}
