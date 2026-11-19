import {expect,test} from 'vitest';
import {compareSourceProperties,summarizePropertyCoverage,compareNodeObservations} from '../scripts/mobile-source-property-audit.mjs';

test('every authored property must be observed before property acceptance can pass',()=>{
 const expected={size:{x:44,y:44},opacity:1,visible:true,effects:[{type:'GLASS',refractionIntensity:0.2}]};
 expect(compareSourceProperties(expected,{size:{x:44,y:44},opacity:1,visible:true})).toMatchObject({status:'INCOMPLETE',missing:['effects']});
 expect(compareSourceProperties(expected,expected).status).toBe('PASS');
 expect(compareSourceProperties(expected,{...expected,opacity:0.5})).toMatchObject({status:'FAIL',mismatched:['opacity']});
});
test('group and vector fragments of one node are not ambiguous node bindings',()=>{
 const raw={guid:{sessionID:1,localID:2},type:'FRAME',size:{x:44,y:44},opacity:1,visible:true,frameMaskDisabled:false};
 const group={sourceId:'1:2',kind:'group',properties:{size:{x:44,y:44},opacity:1,visible:true,clipsContent:true}};
 const result=compareNodeObservations(raw,[group,{sourceId:'1:2',kind:'geometry',properties:{path:'M0 0L1 1'}}]);
 expect(result.mismatched).toEqual([]);
 expect(result.missing).toEqual([]);
 expect(result.status).toBe('PASS');
 expect(compareNodeObservations({...raw,frameMaskDisabled:true},[group])).toMatchObject({status:'FAIL',mismatched:['clipsContent']});
 expect(compareSourceProperties({},{}).status).toBe('INCOMPLETE');
 expect(compareNodeObservations({...raw,stackSpacing:8},[group])).toMatchObject({status:'INCOMPLETE',missing:['stackSpacing']});
 expect(compareNodeObservations({...raw,imageUvTransform:[1,0,0,1,0,0]},[group])).toMatchObject({status:'INCOMPLETE',missing:['imageUvTransform']});
});
test('resolved path representations do not invent numeric radius or boolean operation observations',()=>{
 const raw={guid:{sessionID:1,localID:3},type:'BOOLEAN_OPERATION',booleanOperation:'UNION',cornerRadius:7};
 const observations=[{sourceId:'1:3',kind:'group',properties:{booleanOperation:true,cornerRadius:0,clipsContent:false}},{sourceId:'1:3',kind:'geometry',properties:{path:'M0 0 L1 1'}}];
 expect(compareNodeObservations(raw,observations)).toMatchObject({status:'INCOMPLETE',mismatched:[],missing:expect.arrayContaining(['booleanOperationKind','cornerRadius'])});
});
test('empty coverage or one unresolved visible node cannot certify a complete source frame',()=>{
 expect(summarizePropertyCoverage([]).status).toBe('INCOMPLETE');
 expect(summarizePropertyCoverage([{sourceId:'owned',status:'PASS'},{sourceId:'missing',status:'INCOMPLETE'}]).status).toBe('INCOMPLETE');
 expect(summarizePropertyCoverage([{sourceId:'owned',status:'PASS'}]).status).toBe('PASS');
});
test('measured DOM opacity overrides a matching renderer input instead of certifying the input alone',()=>{
 const raw={guid:{sessionID:2,localID:1},type:'VECTOR',opacity:0.5};
 const group={sourceId:'2:1',kind:'group',properties:{opacity:0.5},actualStyle:{opacity:'1'}};
 expect(compareNodeObservations(raw,[group])).toMatchObject({status:'FAIL',mismatched:['opacity'],measuredProperties:['opacity']});
});
