import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {normalizeSourceEffect} from './extract-mobile-component-evidence.mjs';

const same=(a,b)=>{
 if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<=0.000001;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((value,index)=>same(value,b[index]));
 if(a&&typeof a==='object')return b&&typeof b==='object'&&Object.keys(a).every(key=>same(a[key],b[key]));
 return a===b;
};
export function compareSourceProperties(expected,actual){
 const missing=[],mismatched=[];
 for(const key of Object.keys(expected)){
  if(!actual||!Object.hasOwn(actual,key))missing.push(key);
  else if(!same(expected[key],actual[key]))mismatched.push(key);
 }
 return {status:mismatched.length?'FAIL':missing.length||!Object.keys(expected).length?'INCOMPLETE':'PASS',missing,mismatched};
}
export function summarizePropertyCoverage(nodes){
 const count=status=>nodes.filter(node=>node.status===status).length;
 return {status:!nodes.length||count('INCOMPLETE')?'INCOMPLETE':count('FAIL')?'FAIL':'PASS',nodes:nodes.length,passed:count('PASS'),failed:count('FAIL'),incomplete:count('INCOMPLETE')};
}
export {bindMeasuredSourcePath} from './summarize-mobile-source-acceptance.mjs';
export function compareMeasuredNodeStructure(raw,observed){
 const sourceId=`${raw.guid.sessionID}:${raw.guid.localID}`;
 const expected={};
 if(raw.parentIndex?.guid)expected.parentSourceId=`${raw.parentIndex.guid.sessionID}:${raw.parentIndex.guid.localID}`;
 if(Object.hasOwn(raw,'visible'))expected.visible=raw.visible;
 if(Object.hasOwn(raw,'opacity'))expected.opacity=raw.opacity;
 const groups=observed.filter(node=>node.sourceId===sourceId&&node.kind==='group');
 const bindings=groups.map(node=>{
  const actual={};
  // A missing ancestor tag or another wrapper for this same owner cannot
  // identify the authored parent. Keep the raw markers, but leave the binding open.
  if(typeof node.parentSourceId==='string'&&node.parentSourceId!==sourceId)actual.parentSourceId=node.parentSourceId;
  const css=node.actualStyle;
  if(css&&Number.isFinite(Number.parseFloat(css.opacity)))actual.opacity=Number.parseFloat(css.opacity);
  if(css?.display&&css?.visibility)actual.visible=css.display!=='none'&&css.visibility==='visible';
  return actual;
 });
 const unique=[...new Map(bindings.map(value=>[JSON.stringify(value),value])).values()];
 const actual=unique.length===1?unique[0]:{};
 return {source:'measured DOM hierarchy and computed CSS',expected,actual,...compareSourceProperties(expected,actual),bindingCount:bindings.length,rawParentSourceIds:groups.map(node=>node.parentSourceId??null)};
}
function canonicalEffects(effects,id){
 return effects.map(e=>normalizeSourceEffect(e.rawPayload??e,id)).filter(Boolean).map(({sourceNodeId,rawPayload,...visual})=>visual);
}
export function compareNodeObservations(raw,observed){
 const sourceId=`${raw.guid.sessionID}:${raw.guid.localID}`;
 // Retain unfamiliar authored fields as unverified; a fixed allowlist must not
 // silently omit IMAGE/UV, vector data, resolved glyphs, or component overrides.
 const descriptive=new Set(['guid','phase','type','name','editInfo']);
 const expected=Object.fromEntries(Object.entries(raw).filter(([key])=>!descriptive.has(key)));
 // Figma frameMaskDisabled is the inverse of the renderer's clip flag.
 if(Object.hasOwn(expected,'frameMaskDisabled')){expected.clipsContent=raw.type==='FRAME'&&raw.frameMaskDisabled===false;delete expected.frameMaskDisabled;}
 if(Object.hasOwn(expected,'mask')){expected.isMask=expected.mask;delete expected.mask;}
 if(typeof expected.booleanOperation==='string'){expected.booleanOperationKind=expected.booleanOperation;expected.booleanOperation=raw.type==='BOOLEAN_OPERATION';}
 const groups=observed.filter(node=>node.sourceId===sourceId&&node.kind==='group');
 const unique=[...new Map(groups.map(node=>[JSON.stringify(node.properties),node.properties])).values()];
 const actual=unique.length===1?{...unique[0]}:{};
 const measuredProperties=[];
 const opacities=groups.map(g=>Number.parseFloat(g.actualStyle?.opacity));
 if(opacities.length&&opacities.every(Number.isFinite)&&new Set(opacities).size===1){actual.opacity=opacities[0];measuredProperties.push('opacity');}
 const fragments=observed.filter(node=>node.sourceId===sourceId&&node.kind==='geometry');
 const representationDifferences=[];
 // A flattened path can encode corners without using the group's clip radius.
 // Defer that property to geometry verification; neither a default zero input
 // nor copying the source radius into actual data is a valid observation.
 if(Object.hasOwn(expected,'cornerRadius')&&actual.clipsContent===false&&fragments.length&&Object.hasOwn(actual,'cornerRadius')&&!same(expected.cornerRadius,actual.cornerRadius)){
  representationDifferences.push({property:'cornerRadius',authoredValue:expected.cornerRadius,rendererInput:actual.cornerRadius,reason:'Resolved geometry radius has not been independently measured'});delete actual.cornerRadius;
 }
 if(expected.effects){expected.effects=canonicalEffects(expected.effects,sourceId);if(actual.effects)actual.effects=canonicalEffects(actual.effects,sourceId);}
 const result=compareSourceProperties(expected,actual);
 return {sourceId,sourceType:raw.type,authoredPropertyCount:Object.keys(expected).length,expectedSha256:createHash('sha256').update(JSON.stringify(expected)).digest('hex'),...result,
  observationKind:measuredProperties.length?'renderer-input with separately measured DOM fields':'renderer-input',measuredProperties,bindingCount:groups.length,fragmentCount:fragments.length,representationDifferences,
  reason:unique.length>1?'Conflicting group bindings':unique.length===0?'No group binding; vector/text fragments are inventoried separately':undefined};
}

async function main(){
 const at=process.argv.indexOf('--records');if(at<0)throw Error('Explicit source records directory required');
 const directory=resolve(process.argv[at+1]);const output=resolve(process.argv[process.argv.indexOf('--output')+1]);
 const records=JSON.parse(await readFile(join(directory,'records.json'),'utf8'));const frames=[];
 for(const summary of records.records){
  const record=JSON.parse(await readFile(join(directory,`frame-${summary.frameId.replace(':','-')}.json`),'utf8'));
  const observed=record.runtime?.sourcePropertyObservations??[];
  const paths=record.runtime?.runtimeSourcePathMatches??[];
  const nodes=record.source.nodes.map(raw=>{
   const node=compareNodeObservations(raw,observed);
   const measuredPaths=paths.filter(path=>path.nodeId===node.sourceId);
   return {...node,measuredStructure:compareMeasuredNodeStructure(raw,observed),measuredPathChecks:measuredPaths.map(path=>({kind:path.kind,checks:path.checks,geometryIndexes:path.sourceGeometryIndexes,actualMatrix:path.actualMatrix,expectedMatrices:path.expectedMatrices,gradientComparison:path.gradientComparison??null}))};
  });
  const measuredPathCoverage=Object.fromEntries(['placement','solidPaint','fillRule'].map(key=>[key,Object.fromEntries(['PASS','FAIL','INCOMPLETE'].map(status=>[status,paths.filter(p=>p.checks?.[key]===status).length]))]));
  const measuredGradientCoverage=Object.fromEntries(['PASS','FAIL','INCOMPLETE'].map(status=>[status,paths.filter(path=>path.gradientComparison?.status===status).length]));
  frames.push({frameId:record.frameId,sourceSha256:record.sourceSha256,coverage:summarizePropertyCoverage(nodes),measuredStructureCoverage:summarizePropertyCoverage(nodes.map(node=>node.measuredStructure)),measuredPathCoverage,measuredGradientCoverage,nodes});
 }
 await mkdir(output,{recursive:true});
 await writeFile(join(output,'property-audit.json'),JSON.stringify({schema:2,sourceSha256:records.sourceSha256,frames,scope:'Every source field except explicit document identity/editor metadata; normalized group renderer inputs do not certify DOM output or proprietary optics',excludedDescriptiveFields:['guid','phase','type','name','editInfo'],completePresentedPropertyAcceptance:'INCOMPLETE'},null,2)+'\n');
 console.log(JSON.stringify(frames.map(frame=>({frameId:frame.frameId,...frame.coverage}))));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
