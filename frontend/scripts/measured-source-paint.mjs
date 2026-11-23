const identity=[1,0,0,1,0,0];
const multiply=(l,r)=>[l[0]*r[0]+l[2]*r[1],l[1]*r[0]+l[3]*r[1],l[0]*r[2]+l[2]*r[3],l[1]*r[2]+l[3]*r[3],l[0]*r[4]+l[2]*r[5]+l[4],l[1]*r[4]+l[3]*r[5]+l[5]];
const invert=m=>{if(!Array.isArray(m)||m.length!==6||m.some(v=>!Number.isFinite(v)))return null;const d=m[0]*m[3]-m[1]*m[2];return Math.abs(d)<1e-12?null:[m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];};
const matrix=value=>{const m=value?.match(/^matrix\(([^)]+)\)$/)?.[1].trim().split(/[\s,]+/).map(Number);return m?.length===6&&m.every(Number.isFinite)?m:null;};
const number=value=>typeof value==='string'&&value.endsWith('%')?Number(value.slice(0,-1))/100:Number(value);
const close=(a,b,tolerance=0.000001)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
function color(value){
 if(/^#[0-9a-f]{6}$/i.test(value??''))return {rgb:value.toUpperCase(),alpha:1};
 const channels=value?.match(/^rgba?\(([^)]+)\)$/)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
 if(channels&&[3,4].includes(channels.length)&&channels.every(Number.isFinite))return {rgb:'#'+channels.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase(),alpha:channels[3]??1};
 return null;
}
export function compareMeasuredGradient({actual,definitions,stops,expected}){
 const missing=reason=>({status:'INCOMPLETE',reason});
 if(actual.isDefinition||actual.effectiveVisible===false)return missing('The path is not a displayed primitive');
 const type=expected.paint?.type;
 if(!['GRADIENT_LINEAR','GRADIENT_RADIAL'].includes(type))return missing('Paint has no supported directly observable SVG gradient');
 const id=actual.attributes?.fill?.match(/^url\(#([^)]*)\)$/)?.[1];
 const found=definitions.filter(d=>d.attributes?.id===id);
 if(!id||found.length!==1)return missing('Missing or ambiguous referenced gradient definition');
 const definition=found[0],attributes=definition.attributes;
 const transform=attributes.gradientTransform?matrix(attributes.gradientTransform):identity;
 const p=expected.paint.transform;
 if(!p||!Array.isArray(expected.nodeMatrix)||!Array.isArray(actual.screenMatrix)||!transform)return missing('Source or measured paint coordinate transform is absent');
 const det=p.m00*p.m11-p.m01*p.m10;
 if(!Number.isFinite(det)||Math.abs(det)<1e-12)return missing('Singular source paint transform');
 const inverse=[p.m11/det,-p.m10/det,-p.m01/det,p.m00/det,(p.m01*p.m12-p.m11*p.m02)/det,(p.m10*p.m02-p.m00*p.m12)/det];
 let units=identity;
 if((attributes.gradientUnits??'objectBoundingBox')==='objectBoundingBox'){
  const b=actual.localBox;
  if(!b||![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return missing('Measured object bounding box is absent');
  units=[b.width,0,0,b.height,b.x,b.y];
 }else if(attributes.gradientUnits!=='userSpaceOnUse')return missing('Unknown gradient coordinate units');
 const actualMatrix=multiply(actual.screenMatrix,multiply(units,transform));
 const expectedMatrix=multiply(expected.nodeMatrix,multiply([expected.size.x,0,0,expected.size.y,0,0],inverse));
 const ownerInverse=invert(actual.ownerMatrix);
 if(!ownerInverse||expected.size.x<=0||expected.size.y<=0)return missing('Actual source owner coordinate matrix or nondegenerate node dimensions are absent');
 const actualPaintTransform=multiply([1/expected.size.x,0,0,1/expected.size.y,0,0],multiply(ownerInverse,actualMatrix));
 const screenPlacement=actual.ownerMatrix.every((v,i)=>close(v,expected.nodeMatrix[i],i<4?0.00001:0.01))?'PASS':'FAIL';
 const authored=expected.paint.stops??[];
 const observed=stops.filter(s=>s.parentId===id).map(s=>({position:number(s.attributes.offset??'0'),color:color(s.attributes['stop-color']??s.computedPaint?.stopColor),opacity:number(s.attributes['stop-opacity']??s.computedPaint?.stopOpacity??'1')}));
 if(!authored.length||!observed.length||observed.some(s=>!s.color))return missing('Unresolved authored or measured gradient stops');
 const stopsMatch=authored.length===observed.length&&authored.every((s,i)=>{
  const c=s.color??s.authoredColor,rgba=[c?.r??c?.c0,c?.g??c?.c1,c?.b??c?.c2];
  if(rgba.some(v=>!Number.isFinite(v)))return false;
  const hex='#'+rgba.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('').toUpperCase();
  return close(s.position,observed[i].position)&&hex===observed[i].color.rgb&&close(c.a??c.c3??1,observed[i].opacity*observed[i].color.alpha);
 });
 const axes=type==='GRADIENT_LINEAR'?[attributes.x1??'0',attributes.y1??'0',attributes.x2??'1',attributes.y2??'0'].map(number).every((v,i)=>close(v,[0,0,1,0][i])):[attributes.cx??'.5',attributes.cy??'.5',attributes.r??'.5',attributes.fx??attributes.cx??'.5',attributes.fy??attributes.cy??'.5'].map(number).every(v=>close(v,.5));
 const checks={type:definition.tag===(type==='GRADIENT_LINEAR'?'linearGradient':'radialGradient')&&axes?'PASS':'FAIL',stops:stopsMatch?'PASS':'FAIL',transform:actualPaintTransform.every((v,i)=>close(v,inverse[i],0.00001))?'PASS':'FAIL',opacity:close(actual.effectiveOpacity,expected.inheritedOpacity*(expected.paint.opacity??1))?'PASS':'FAIL'};
 return {status:Object.values(checks).every(s=>s==='PASS')?'PASS':'FAIL',scope:'Paint parameters in the measured owner coordinate system; screen placement is independent',checks,screenPlacement,definitionId:id,actualMatrix,expectedMatrix,actualPaintTransform,expectedPaintTransform:inverse,actualStops:observed};
}
