import type {Skia,SkImage,SkPicture} from '@shopify/react-native-skia';
import type {} from '@shopify/react-native-skia/lib/module/views/api';
/** Publish the existing optical output without a second React scene-tree commit. */
export function nativeImagePicture(api:typeof Skia,image:SkImage,width:number,height:number):SkPicture{
 'worklet';
 const recorder=api.PictureRecorder(),canvas=recorder.beginRecording(api.XYWHRect(0,0,width,height)),paint=api.Paint();
 canvas.drawImageRect(image,api.XYWHRect(0,0,image.width(),image.height()),api.XYWHRect(0,0,width,height),paint);
 const picture=recorder.finishRecordingAsPicture();paint.dispose();recorder.dispose();return picture;
}
