const {pairs}=require('./mobile-visual-contract.cjs');
const names=new Set(pairs.map(([actual])=>actual));
const sha=/^[a-f0-9]{64}$/;
const metadata=['sourceSha256','fixtureVersion','browserVersion','platform'];
const rowKeys=['actual','actualSha256','route','viewport','fontScale','state'];
const candidateKeys=['schema',...metadata,'rows'];
const approvalKeys=[...candidateKeys,'scope','approvedBy','approvedAt','approvalEvidence'];
function onlyKeys(object,allowed){
 return object&&typeof object==='object'&&!Array.isArray(object)
  &&Object.keys(object).length===allowed.length&&Object.keys(object).every(k=>allowed.includes(k));
}
function productBaselineName(name){
 if(!names.has(name))throw Error('Invalid product baseline name');
 return 'product-'+name;
}
function validateRows(rows,approval=false){
 if(!Array.isArray(rows)||rows.length!==26)throw Error('Product approval requires all 26 formal states');
 const seen=new Set();
 for(const row of rows){
  if(!onlyKeys(row,approval?[...rowKeys,'allowedDifferences']:rowKeys)||!names.has(row.actual)||seen.has(row.actual)
   ||!sha.test(row.actualSha256)||typeof row.route!=='string'||!/^\/[A-Za-z0-9_/-]*$/.test(row.route)
   ||!onlyKeys(row.viewport,['width','height'])||row.viewport.width!==375||row.viewport.height!==812
   ||row.fontScale!==1||typeof row.state!=='string'||!row.state)throw Error('Invalid product approval row');
  if(approval&&(!Array.isArray(row.allowedDifferences)||row.allowedDifferences.some(d=>typeof d!=='string'||!d.trim())))throw Error('Invalid approved differences');
  seen.add(row.actual);
 }
}
function assertProductApproval(approval,candidate){
 if(!onlyKeys(approval,approvalKeys)||approval.schema!==1||approval.scope!=='mobile-product'||approval.approvedBy!=='user'
  ||typeof approval.approvedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(approval.approvedAt)||!Number.isFinite(Date.parse(approval.approvedAt))
  ||typeof approval.approvalEvidence!=='string'||!approval.approvalEvidence.trim())throw Error('Explicit user screenshot approval is required');
 if(!onlyKeys(candidate,candidateKeys)||candidate.schema!==1)throw Error('Invalid product candidate');
 for(const k of metadata){
  if(typeof candidate[k]!=='string'||!candidate[k]||approval[k]!==candidate[k])throw Error('Product approval input mismatch: '+k);
 }
 if(!sha.test(candidate.sourceSha256)||!sha.test(candidate.fixtureVersion))throw Error('Invalid product input hash');
 validateRows(approval.rows,true);validateRows(candidate.rows);
 const approved=new Map(approval.rows.map(row=>[row.actual,row]));
 for(const row of candidate.rows){
  const baseline=approved.get(row.actual);
  if(baseline.actualSha256!==row.actualSha256)throw Error('Product approval hash mismatch: '+row.actual);
  if(baseline.route!==row.route||baseline.state!==row.state||baseline.fontScale!==row.fontScale
   ||baseline.viewport.width!==row.viewport.width||baseline.viewport.height!==row.viewport.height)throw Error('Product approval rendering state mismatch');
 }
}
const supplementalNames=new Set(['settings','privacy','password-recovery','notifications','billing','community-notes','library-favorites','library-recent','app-detail-app'].flatMap(route=>[320,360,375,390,430].map(width=>`${route}-${width}.png`)));
function assertSupplementalApproval(approval,{name,provenance,baselineHash}){
 if(approval?.schema!==1||approval.scope!=='mobile-product-supplemental'||approval.approvedBy!=='user'||!sha.test(approval.approvalEvidence??'')||!Number.isFinite(Date.parse(approval.approvedAt??''))||approval.rows?.length!==45)throw Error('Explicit approval for all auxiliary screenshots is required');
 const seen=new Set();
 for(const row of approval.rows){
  const key=row.file?.replace(/^supplemental\//,'');
  if(!supplementalNames.has(key)||row.file!==`supplemental/${key}`||row.baseline!==`supplemental-${key}`||!sha.test(row.sha256??'')||seen.has(key))throw Error('Invalid auxiliary baseline');
  seen.add(key);
 }
 const row=approval.rows.find(row=>row.file===`supplemental/${name}`);
 if(!row||row.sha256!==baselineHash)throw Error('Auxiliary baseline hash mismatch');
 if(JSON.stringify(row.provenance)!==JSON.stringify(provenance))throw Error('Auxiliary rendering provenance mismatch');
 return row;
}
module.exports={assertProductApproval,assertSupplementalApproval,productBaselineName};
