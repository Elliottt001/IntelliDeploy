import {expect,test} from 'vitest';
import {compareMeasuredGradient} from '../scripts/measured-source-paint.mjs';
const input={
 actual:{attributes:{fill:'url(#paint)'},screenMatrix:[10,0,0,-10,12,42],ownerMatrix:[1,0,0,1,10,20],effectiveOpacity:0.5,effectiveVisible:true},
 definitions:[{tag:'linearGradient',attributes:{id:'paint',gradientUnits:'userSpaceOnUse',gradientTransform:'matrix(10 0 0 -5 -.2 2.2)',x1:'0',y1:'0',x2:'1',y2:'0'}}],
 stops:[{parentId:'paint',attributes:{offset:'0','stop-color':'#FF0000','stop-opacity':'1'}},{parentId:'paint',attributes:{offset:'1','stop-color':'#0000FF','stop-opacity':'.5'}}],
 expected:{nodeMatrix:[1,0,0,1,10,20],size:{x:100,y:50},inheritedOpacity:1,paint:{type:'GRADIENT_LINEAR',opacity:0.5,transform:{m00:1,m10:0,m01:0,m11:1,m02:0,m12:0},stops:[{position:0,color:{r:1,g:0,b:0,a:1}},{position:1,color:{r:0,g:0,b:1,a:0.5}}]}},
};
test('compares actual referenced stops and composed screen paint coordinates',()=>{
 expect(compareMeasuredGradient(input)).toMatchObject({status:'PASS',actualMatrix:[100,0,0,50,10,20]});
 expect(compareMeasuredGradient({...input,stops:[input.stops[0],{...input.stops[1],attributes:{...input.stops[1].attributes,'stop-color':'#00FF00'}}]})).toMatchObject({status:'FAIL',checks:{stops:'FAIL'}});
 expect(compareMeasuredGradient({...input,actual:{...input.actual,effectiveOpacity:1}})).toMatchObject({status:'FAIL',checks:{opacity:'FAIL'}});
});
test('missing, ambiguous, hidden and unsupported gradient definitions remain unverified',()=>{
 expect(compareMeasuredGradient({...input,definitions:[]})).toMatchObject({status:'INCOMPLETE'});
 expect(compareMeasuredGradient({...input,definitions:[...input.definitions,...input.definitions]})).toMatchObject({status:'INCOMPLETE'});
 expect(compareMeasuredGradient({...input,actual:{...input.actual,effectiveVisible:false}})).toMatchObject({status:'INCOMPLETE'});
 expect(compareMeasuredGradient({...input,expected:{...input.expected,paint:{...input.expected.paint,type:'GRADIENT_ANGULAR'}}})).toMatchObject({status:'INCOMPLETE'});
});
test('compares node-space gradient parameters separately from screen placement',()=>{
 const moved={...input.actual,screenMatrix:[10,0,0,-10,13,42],ownerMatrix:[1,0,0,1,11,20]};
 expect(compareMeasuredGradient({...input,actual:moved})).toMatchObject({status:'PASS',checks:{transform:'PASS'},screenPlacement:'FAIL'});
 expect(compareMeasuredGradient({...input,actual:{...input.actual,ownerMatrix:undefined}})).toMatchObject({status:'INCOMPLETE'});
});
