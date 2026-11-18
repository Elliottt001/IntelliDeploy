import {expect,test} from 'vitest';
import {duplicateRuntimeSymbols} from '../scripts/inspect-ios-runtime-linkage.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
test('native plugin registers scene and source React properties',()=>{
 const plugin=require('../plugins/withIntelliDeployIOS.js');
 const config=plugin({name:'IntelliDeploy',slug:'intellideploy'});
 expect(config.mods.ios.infoPlist).toBeTypeOf('function');
 expect(config.mods.ios.appDelegate).toBeTypeOf('function');
 expect(config.mods.ios.podfileProperties).toBeTypeOf('function');
});
test('linkage inspection catches runtime classes owned by two images',()=>{
 const symbol='_TtC10RCTSwiftUI23RCTSwiftUIContainerView';
 expect(duplicateRuntimeSymbols([{path:'app',symbols:[symbol]},{path:'React',symbols:[symbol]}])).toEqual([[symbol,['app','React']]]);
 expect(duplicateRuntimeSymbols([{path:'app',symbols:[symbol]},{path:'React',symbols:[]}])).toEqual([]);
});
