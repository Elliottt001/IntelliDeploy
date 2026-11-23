import {useMemo,useState} from 'react';
import {PixelRatio,Pressable,Text,View} from 'react-native';
import {Skia,ColorType,AlphaType,type SkImage,type SkSurface} from '@shopify/react-native-skia';
import {runOnUI,runOnJS} from 'react-native-reanimated';
import {renderNativeGroupScene} from '../../components/mobile/glass/nativeGroupScene';
import type {FigmaTreeNode} from '../../components/mobile/FigmaTree';
export default function HomeUiGpu(){
 const [result,setResult]=useState('WAITING');
 const data=useMemo(()=>{
  const base={size:{x:36,y:24},transform:{m00:1,m01:0,m02:0,m10:0,m11:1,m12:0},opacity:1,visible:true,clipsContent:false,mask:false,booleanOperation:false,maskPaths:[],effects:[],children:[]} as const;
  const glass={type:'GLASS',radius:4,refractionRadius:3,refractionIntensity:.5,specularIntensity:0,chromaticAberration:.2};
  const node:FigmaTreeNode={...base,sourceNodeId:'99002:0',geometry:[],children:[{...base,sourceNodeId:'99002:1',effects:[glass,{type:'INNER_SHADOW',radius:4,offset:{x:1,y:1},color:'#222222',opacity:.25},{type:'NOISE',radius:0,noiseSize:{x:1,y:1},seed:5,density:.4,color:'#555555',opacity:.1}],geometry:[{sourceNodeId:'99002:1',path:'M3 3 H30 V21 H3 Z',fill:'#ffffff',opacity:.4}]}]};
  const dpr=PixelRatio.get(),surface=Skia.Surface.Make(36*dpr,24*dpr)!;surface.getCanvas().clear(Skia.Color('#6688ff'));surface.flush();const background=surface.makeImageSnapshot();surface.dispose();
  return {node,dpr,background};
 },[]);
 async function compare(){
  const options={width:36,height:24,dpr:data.dpr,backdrops:[{image:data.background,x:0,y:0,width:36,height:24}]};
  const oracle=renderNativeGroupScene(Skia,data.node,options);
  const complete=(actual:SkImage,textureBacked:boolean)=>{
   try{
    const info={width:36*data.dpr,height:24*data.dpr,colorType:ColorType.RGBA_8888,alphaType:AlphaType.Unpremul};
    const a=actual.readPixels(0,0,info),b=oracle.readPixels(0,0,info);if(!a||!b)throw Error('Missing actual GPU pixels');
    let total=0,changed=0,max=0;for(let i=0;i<a.length;i+=4){let pixel=false;for(let c=0;c<4;c++){const delta=Math.abs(a[i+c]-b[i+c]);total+=delta;max=Math.max(max,delta);if(c<3&&delta>32)pixel=true;}if(pixel)changed++;}
    const mae=total/a.length/255,ratio=changed/(a.length/4);
    setResult(JSON.stringify({status:textureBacked&&mae<=.08&&ratio<=.03?'PASS':'FAIL',textureBacked,mae,changedPixelRatio:ratio,max,dpr:data.dpr}));
   }finally{actual.dispose();oracle.dispose();}
  };
  runOnUI(()=>{'worklet';const outputSurface={value:null as SkSurface|null};const image=renderNativeGroupScene(Skia,data.node,{...options,surfaceBackend:'ui-gpu',outputSurface});const textureBacked=(image as unknown as {isTextureBacked():boolean}).isTextureBacked();const transferable=image.makeNonTextureImage();image.dispose();outputSurface.value?.dispose();runOnJS(complete)(transferable,textureBacked);})();
 }
 return <View style={{paddingTop:80}}><Pressable testID="home-ui-gpu-run" onPress={()=>void compare()} style={{height:48}}><Text>Compare UI GPU and raster pixels</Text></Pressable><Text testID="home-ui-gpu-result">{result}</Text></View>;
}
