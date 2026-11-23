import {useMemo,useRef,useState} from 'react';
import {Canvas,Skia,type CanvasRef,ColorType,AlphaType} from '@shopify/react-native-skia';
import {PixelRatio,Pressable,Text,View} from 'react-native';
import {createElement} from 'react';
import {productGpuScene,createProductGpuResources} from '../../components/mobile/glass/productGpuScene';
import {renderNativeGroupScene} from '../../components/mobile/glass/nativeGroupScene';
import type {FigmaTreeNode} from '../../components/mobile/FigmaTree';
export default function GpuParity(){
 const ref=useRef<CanvasRef>(null),[result,setResult]=useState('WAITING');
 const data=useMemo(()=>{
  const base={size:{x:36,y:24},transform:{m00:1,m10:0,m01:0,m11:1,m02:0,m12:0},visible:true,opacity:1,clipsContent:false,booleanOperation:false,mask:false,maskPaths:[],effects:[],children:[]} as const;
  const glass={type:'GLASS',radius:4,refractionRadius:3,refractionIntensity:.5,specularIntensity:0,chromaticAberration:.2};
  const node:FigmaTreeNode={...base,sourceNodeId:'folder-test',geometry:[],children:[{...base,sourceNodeId:'99000:1',effects:[glass],geometry:[{sourceNodeId:'99000:1',path:'M3 3 H28 V20 H3 Z',fill:'#ffffff',opacity:.4}]},{...base,sourceNodeId:'99000:2',effects:[glass],geometry:[{sourceNodeId:'99000:2',path:'M10 4 H33 V22 H10 Z',fill:'#ff0000',opacity:.3}]}]};
  const dpr=PixelRatio.get(),input=Skia.Surface.Make(Math.round(36*dpr),Math.round(24*dpr))!,paint=Skia.Paint();
  // Production captures have device-pixel dimensions. Avoid introducing an
  // unrelated image upsampling comparison outside the optical surfaces.
  for(let x=0;x<Math.round(36*dpr);x++){paint.setColor(Skia.Color(Math.floor(x/dpr)%2?'#0000ff':'#00ff00'));input.getCanvas().drawRect(Skia.XYWHRect(x,0,1,Math.round(24*dpr)),paint);}input.flush();const background=input.makeImageSnapshot();paint.dispose();input.dispose();
  const resources=createProductGpuResources(),pad=8;
  const scene=createElement('skGroup',{},createElement('skImage',{image:background,x:pad,y:pad,width:36,height:24,fit:'fill'}),productGpuScene(Skia,node,resources,[1,0,0,1,pad,pad]));
  return {node,background,resources,pad,scene};
 },[]);
 async function compare(){
  try{
   const dpr=PixelRatio.get(),actual=await ref.current!.makeImageSnapshotAsync();
   const oracle=renderNativeGroupScene(Skia,data.node,{width:36,height:24,dpr,backdrops:[{image:data.background,x:0,y:0,width:36,height:24}]});
   const info={width:Math.round(36*dpr),height:Math.round(24*dpr),colorType:ColorType.RGBA_8888,alphaType:AlphaType.Unpremul};
   const pixels=actual.readPixels(Math.round(data.pad*dpr),Math.round(data.pad*dpr),info),expected=oracle.readPixels(0,0,info);
   if(!pixels||!expected)throw Error('Native parity readback missing');
   let maximum=0,total=0;const differences:Array<{x:number;y:number;delta:number}>=[];
   for(let i=0;i<pixels.length;i++){const delta=Math.abs(pixels[i]-expected[i]);maximum=Math.max(maximum,delta);total+=delta;if(delta>2&&differences.length<20){const p=Math.floor(i/4);differences.push({x:p%info.width,y:Math.floor(p/info.width),delta});}}
   const samples=[[0,0],[10,10],[20,8],[30,20]].map(([x,y])=>{const i=(Math.round(y*dpr)*info.width+Math.round(x*dpr))*4;return {x,y,actual:Array.from(pixels.slice(i,i+4)),expected:Array.from(expected.slice(i,i+4))};});
   let changedPixels=0;
   for(let i=0;i<pixels.length;i+=4){if([0,1,2].some(c=>Math.abs(pixels[i+c]-expected[i+c])>32))changedPixels++;}
   const meanAbsoluteError=total/pixels.length/255,changedPixelRatio=changedPixels/(pixels.length/4);
   const report={status:meanAbsoluteError<=.08&&changedPixelRatio<=.03?'PASS':'FAIL',comparisonPolicy:'Existing production PNG thresholds; this does not certify exact fixture RGBA identity',strictRgbaIdentity:maximum===0?'PASS':'FAIL',maximumError:maximum,meanAbsoluteError,changedPixelRatio,channelDelta:32,dpr,pixels:pixels.length,samples,differences,source:'actual native Canvas async snapshot versus native raster oracle'};
   console.info('NATIVE_GPU_PARITY '+JSON.stringify(report));setResult(JSON.stringify(report));actual.dispose();oracle.dispose();
  }catch(error){setResult('ERROR '+String(error));}
 }
 return <View style={{paddingTop:80}}><Canvas ref={ref} style={{width:52,height:40}}>{data.scene}</Canvas><Pressable testID="gpu-parity-compare" onPress={()=>void compare()} style={{height:48}}><Text>Compare actual native pixels</Text></Pressable><Text testID="gpu-parity-result">{result}</Text></View>;
}
