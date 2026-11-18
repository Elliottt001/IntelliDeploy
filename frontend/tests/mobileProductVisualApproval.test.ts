import {expect,test} from 'vitest';
import {pairs} from '../scripts/mobile-visual-contract.cjs';
import {assertProductApproval,productBaselineName} from '../scripts/mobile-product-visual-contract.cjs';
const candidate=()=>({schema:1,sourceSha256:'a'.repeat(64),fixtureVersion:'b'.repeat(64),browserVersion:'154.0.0',platform:'darwin',
 rows:pairs.map(([actual])=>({actual,actualSha256:'c'.repeat(64),route:actual.startsWith('login')?'/login':'/community',viewport:{width:375,height:812},fontScale:1,state:'fixture'}))});
const approved=(c:ReturnType<typeof candidate>)=>({...structuredClone(c),scope:'mobile-product',approvedBy:'user',
 approvedAt:'2026-11-18T00:00:00Z',approvalEvidence:'local explicit screenshot approval',
 rows:c.rows.map(row=>({...structuredClone(row),allowedDifferences:['API fixture content']}))});
test('missing or forged approval cannot install product baselines',()=>{
 const c=candidate();expect(()=>assertProductApproval(null,c)).toThrow(/approval/i);
 expect(()=>assertProductApproval({...approved(c),approvedBy:'agent'},c)).toThrow(/approval/i);
 expect(()=>assertProductApproval({...approved(c),approvalEvidence:''},c)).toThrow(/approval/i);
});
test('approval binds every exact baseline and its rendering inputs',()=>{
 const c=candidate(),a=approved(c);expect(()=>assertProductApproval(a,c)).not.toThrow();
 for(const field of ['sourceSha256','fixtureVersion','browserVersion','platform'] as const){
  expect(()=>assertProductApproval(a,{...c,[field]:'changed'})).toThrow();
 }
 const changed=structuredClone(c);changed.rows[0].actualSha256='d'.repeat(64);
 expect(()=>assertProductApproval(a,changed)).toThrow(/hash/i);
 const shifted=structuredClone(c);shifted.rows[0].fontScale=1.6;
 expect(()=>assertProductApproval(a,shifted)).toThrow();
});
test('all formal states must be unique and valid without an expanded mask',()=>{
 const c=candidate(),a=approved(c);
 expect(()=>assertProductApproval(a,{...c,rows:c.rows.slice(1)})).toThrow(/26/i);
 const duplicate=structuredClone(c);duplicate.rows[1]=duplicate.rows[0];
 expect(()=>assertProductApproval(a,duplicate)).toThrow();
 expect(()=>assertProductApproval({...a,mask:'hide-card-bodies'},c)).toThrow();
});
test('product names cannot overwrite original or traverse snapshot directories',()=>{
 expect(productBaselineName('login-page-01.png')).toBe('product-login-page-01.png');
 for(const name of ['../login.png','login.png','login-page-99.png'])expect(()=>productBaselineName(name)).toThrow();
});
