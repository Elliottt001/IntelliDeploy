import {createRequire} from 'node:module';
import {expect,test} from 'vitest';
import {nativeNoiseTexture,disposeNativeNoiseTextures} from '../components/mobile/glass/nativeNoiseTexture';
const require=createRequire(import.meta.url);
test('reuses deterministic source noise pixels and keeps different source seeds distinct',async()=>{
 const init=require('canvaskit-wasm/bin/full/canvaskit.js'),ck=await init({locateFile:(f:string)=>require.resolve('canvaskit-wasm/bin/full/'+f)});
 const api=require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia').JsiSkApi(ck);
 const effect={type:'NOISE',radius:4,noiseSize:1,density:.7,seed:5,opacity:.4,sourceColor:{r:.5,g:.2,b:.8,a:1}} as any;
 const a=nativeNoiseTexture(api,effect,24,16),b=nativeNoiseTexture(api,{...effect},24,16);
 expect(a).toBe(b);
 const info={width:24,height:16,colorType:4,alphaType:3};const pixels=Array.from(a.readPixels(0,0,info)!);
 const different=nativeNoiseTexture(api,{...effect,seed:9},24,16);
 expect(Array.from(different.readPixels(0,0,info)!)).not.toEqual(pixels);
 disposeNativeNoiseTextures();const again=nativeNoiseTexture(api,effect,24,16);
 expect(Array.from(again.readPixels(0,0,info)!)).toEqual(pixels);disposeNativeNoiseTextures();
});
