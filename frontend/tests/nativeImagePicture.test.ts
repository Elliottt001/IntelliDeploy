import {createRequire} from 'node:module';
import {expect,test} from 'vitest';
import {nativeImagePicture} from '../components/mobile/glass/nativeImagePicture';
const require=createRequire(import.meta.url);
test('publishes an existing scene image with unchanged pixels and logical dimensions',async()=>{
 const init=require('canvaskit-wasm/bin/full/canvaskit.js'),ck=await init({locateFile:(f:string)=>require.resolve('canvaskit-wasm/bin/full/'+f)});
 const api=require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia').JsiSkApi(ck);
 const input=api.Surface.Make(24,16),paint=api.Paint();
 input.getCanvas().clear(api.Color('#002244'));paint.setColor(api.Color('#ff4422'));
 input.getCanvas().drawRect(api.XYWHRect(3,2,12,9),paint);input.flush();const image=input.makeImageSnapshot();
 const picture=nativeImagePicture(api,image,12,8),out=api.Surface.Make(24,16);out.getCanvas().scale(2,2);out.getCanvas().drawPicture(picture);out.flush();const shown=out.makeImageSnapshot();
 const info={width:24,height:16,colorType:4,alphaType:3};expect(Array.from(shown.readPixels(0,0,info))).toEqual(Array.from(image.readPixels(0,0,info)));
 shown.dispose();image.dispose();picture.dispose();out.dispose();paint.dispose();input.dispose();
});
