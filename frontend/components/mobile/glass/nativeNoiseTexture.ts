import type {Skia,SkImage} from '@shopify/react-native-skia';
import {ColorType,AlphaType} from '@shopify/react-native-skia/src/skia/types';
import type {FigmaSourceEffect} from '../FigmaEffects';
import {evaluateGlassField} from './sourceGlassModel';
const textures=new Map<object,Map<string,SkImage>>();
/** Source noise is deterministic in local coordinates, independent of backdrop. */
export function nativeNoiseTexture(api:typeof Skia,e:FigmaSourceEffect,width:number,height:number):SkImage{
 'worklet';
 const w=Math.max(1,Math.ceil(width)),h=Math.max(1,Math.ceil(height)),key=JSON.stringify([w,h,e]);
 let cache=textures.get(api);if(!cache){cache=new Map();textures.set(api,cache);}
 const previous=cache.get(key);if(previous)return previous;
 const source=e.sourceColor??(typeof e.color==='object'?e.color:undefined);
 const c=source?Float32Array.of(source.r,source.g,source.b,source.a):api.Color(typeof e.color==='string'?e.color:'#000000');
 const bytes=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const f=evaluateGlassField(e,{x,y,width:w,height:h,distance:0,normal:{x:0,y:0}}),i=(y*w+x)*4;
  bytes[i]=c[0]*255;bytes[i+1]=c[1]*255;bytes[i+2]=c[2]*255;
  bytes[i+3]=Math.round(f.noiseAlpha*(e.sourceColor?.a??(typeof e.color==='object'?e.color.a:1))*255);
 }
 const data=api.Data.fromBytes(bytes),image=api.Image.MakeImage({width:w,height:h,colorType:ColorType.RGBA_8888,alphaType:AlphaType.Unpremul},data,w*4);
 (data as unknown as {dispose?:()=>void}).dispose?.();
 if(!image)throw Error('Source noise image allocation failed');cache.set(key,image);
 if(cache.size>24){const oldest=cache.keys().next().value!;cache.get(oldest)!.dispose();cache.delete(oldest);}
 return image;
}
export function disposeNativeNoiseTextures(){'worklet';for(const cache of textures.values())for(const image of cache.values())image.dispose();textures.clear();}
