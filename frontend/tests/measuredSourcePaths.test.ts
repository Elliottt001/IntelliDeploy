import {expect,test} from 'vitest';
import {bindMeasuredSourcePath} from '../scripts/mobile-source-property-audit.mjs';
import {sourceSolidPaints} from '../scripts/summarize-mobile-source-acceptance.mjs';
const actual={sourceOwner:null,screenMatrix:[1,0,0,1,20,40],attributes:{d:'M0 0 L10 10',fill:'#112233','fill-rule':'nonzero',opacity:'0.5'},effectiveOpacity:0.5,isDefinition:false};
const candidate={nodeId:'1:2',kind:'fill',path:'M0 0 L10 10',screenMatrix:[1,0,0,1,20,40],solidPaints:[{color:'#112233',effectiveOpacity:0.5}],fillRule:'nonzero'};
test('binds identical paths by measured placement and checks actual color alpha',()=>{
 const other={...candidate,nodeId:'1:3',screenMatrix:[1,0,0,1,200,40]};
 expect(bindMeasuredSourcePath({actual,candidates:[candidate,other]})).toMatchObject({status:'PASS',nodeId:'1:2',checks:{placement:'PASS',solidPaint:'PASS',fillRule:'PASS'}});
 expect(bindMeasuredSourcePath({actual:{...actual,effectiveOpacity:0.25},candidates:[candidate]})).toMatchObject({status:'FAIL',checks:{solidPaint:'FAIL'}});
});
test('ambiguous owners and definition-only paths do not count as visible source matches',()=>{
 expect(bindMeasuredSourcePath({actual,candidates:[candidate,{...candidate,nodeId:'1:3'}]}).status).toBe('INCOMPLETE');
 expect(bindMeasuredSourcePath({actual:{...actual,isDefinition:true},candidates:[candidate]}).status).toBe('INCOMPLETE');
 expect(bindMeasuredSourcePath({actual:{...actual,effectiveVisible:false},candidates:[candidate]}).status).toBe('INCOMPLETE');
 expect(bindMeasuredSourcePath({actual:{...actual,sourceOwner:'1:2',screenMatrix:[1,0,0,1,24,40]},candidates:[candidate]})).toMatchObject({status:'FAIL',checks:{placement:'FAIL'}});
});
test('glyph fill color and inherited alpha use authored text fills',()=>{
 const raw={fillPaints:[{type:'SOLID',color:{r:1,g:0,b:0,a:0.5},opacity:0.4}],strokePaints:[{type:'SOLID',color:{r:0,g:0,b:1,a:1}}]};
 expect(sourceSolidPaints(raw,'glyph',0.5)).toEqual([{color:'#FF0000',effectiveOpacity:0.1}]);
 expect(sourceSolidPaints(raw,'stroke',1)).toEqual([{color:'#0000FF',effectiveOpacity:1}]);
 expect(sourceSolidPaints({fillPaints:[{type:'GRADIENT_LINEAR'}]},'glyph',1)).toEqual([]);
});
test('character-level glyph paint overrides the text node default fill',()=>{
 const raw={fillPaints:[{type:'SOLID',color:{r:0,g:0,b:0,a:1}}],textData:{characterStyleIDs:[7,8,0],styleOverrideTable:[{styleID:7,fillPaints:[{type:'GRADIENT_LINEAR'}]},{styleID:8,fillPaints:[{type:'SOLID',color:{r:1,g:0,b:0,a:0.5}}]}]}};
 expect(sourceSolidPaints(raw,'glyph',1,{firstCharacter:0})).toEqual([]);
 expect(sourceSolidPaints(raw,'glyph',1,{firstCharacter:1})).toEqual([{color:'#FF0000',effectiveOpacity:0.5}]);
 expect(sourceSolidPaints(raw,'glyph',1,{firstCharacter:2})).toEqual([{color:'#000000',effectiveOpacity:1}]);
});
