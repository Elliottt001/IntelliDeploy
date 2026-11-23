import {Fragment,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {PixelRatio,Pressable,Text,View} from 'react-native';
import {SkiaPictureView,Skia,ColorType,AlphaType,type SkImage} from '@shopify/react-native-skia';
import type {} from '@shopify/react-native-skia/lib/module/views/api';
import {captureNativeViewImage} from '../../components/mobile/sourceRouteSnapshot.native';
import {renderNativeGroupScene} from '../../components/mobile/glass/nativeGroupScene';
import type {FigmaTreeNode} from '../../components/mobile/FigmaTree';

const keys=['store','products','community','profile'],width=170,height=300;
const base={size:{x:width,y:90},transform:{m00:1,m01:0,m02:0,m10:0,m11:1,m12:0},opacity:1,visible:true,clipsContent:false,mask:false,booleanOperation:false,maskPaths:[],effects:[],children:[]} as const;
const node:FigmaTreeNode={...base,sourceNodeId:'99001:1',geometry:[],children:[{...base,sourceNodeId:'99001:2',effects:[{type:'GLASS',radius:4,refractionRadius:3,refractionIntensity:.5,specularIntensity:0,chromaticAberration:.2}],geometry:[{sourceNodeId:'99001:2',path:'M2 2 H168 V88 H2 Z',fill:'#ffffff',opacity:.4}]}]};
type State={expanded:string|null;visible:readonly string[];images:ReadonlyMap<string,SkImage>;revision:number};
function FixtureCard({name,index,state,onPress,onMount,canvasRef}:{name:string;index:number;state:State;onPress:()=>void;onMount:()=>void;canvasRef?:(ref:SkiaPictureView|null)=>void}){
 useEffect(onMount,[]);
 const image=state.images.get(name);
 const picture=useMemo(()=>{const recorder=Skia.PictureRecorder(),canvas=recorder.beginRecording(Skia.XYWHRect(0,0,width,90));if(image){const paint=Skia.Paint();canvas.drawImageRect(image,Skia.XYWHRect(0,0,image.width(),image.height()),Skia.XYWHRect(0,0,width,90),paint);paint.dispose();}const next=recorder.finishRecordingAsPicture();recorder.dispose();return next;},[image]);
 useEffect(()=>()=>picture.dispose(),[picture]);
 return <View style={{position:'absolute',top:index*70,left:0,width,height:90,opacity:state.visible.includes(name)?1:0}}>
  <SkiaPictureView ref={canvasRef} picture={picture} style={{position:'absolute',width,height:90}}/>
  <Pressable testID={'fixture-'+name} onPress={onPress} style={{height:90}}><Text style={{fontSize:14,padding:8,color:'#202044'}}>{name}</Text><View style={{position:'absolute',right:8,top:8,width:12,height:12,backgroundColor:['#f00','#0f0','#00f','#f0f'][index]}}/></Pressable>
 </View>;
}
function Legacy({order,index=0,render}:{order:readonly string[];index?:number;render:(key:string)=>ReactNode}):ReactNode{
 if(index===order.length)return null;
 return <Fragment>{render(order[index])}<Legacy order={order} index={index+1} render={render}/></Fragment>;
}
export default function HomeCardCaptureFixture(){
 const oracle=useRef<View>(null),candidate=useRef<View>(null),mounts=useRef(0),tapped=useRef('');
 const [state,setState]=useState<State>({expanded:null,visible:[],images:new Map(),revision:0}),[result,setResult]=useState('WAITING');
 const committed=useRef<(()=>void)|null>(null),images=useRef<SkImage[]>([]),running=useRef(false);
 const canvases=useRef(new Map<string,SkiaPictureView>());
 useLayoutEffect(()=>{committed.current?.();committed.current=null;},[state]);
 useEffect(()=>()=>{for(const image of images.current)image.dispose();},[]);
 const render=(key:string)=> <FixtureCard key={key} name={key} index={keys.indexOf(key)} state={state} onPress={()=>{tapped.current=key;setResult('TAPPED '+key);}} onMount={()=>{mounts.current++;}}/>;
 const order=keys.filter(k=>k!==state.expanded).concat(state.expanded?[state.expanded]:[]);
 const commit=(next:State)=>new Promise<void>(resolve=>{committed.current=resolve;setState(next);});
 async function run(){
  if(running.current)return;running.current=true;const results:unknown[]=[];
  try{
   for(const expanded of [null,...keys]){
    const paintOrder=keys.filter(k=>k!==expanded).concat(expanded?[expanded]:[]);
    let next:State={expanded,visible:[],images:new Map(),revision:state.revision+1};await commit(next);
    for(const key of paintOrder){
     // Snapshot the actual preceding RN content while the current and later
     // card remain invisible. No current/late pixels enter the glass shader.
     const background=await captureNativeViewImage(candidate);if(!background)throw Error('Missing actual native prefix');
     const output=renderNativeGroupScene(Skia,node,{width,height:90,dpr:PixelRatio.get(),backdrops:[{image:background,x:0,y:-keys.indexOf(key)*70,width,height}]});
     background.dispose();images.current.push(output);
     next={...next,visible:[...next.visible,key],images:new Map([...next.images,[key,output]]),revision:next.revision+1};await commit(next);
     const canvas=canvases.current.get(key);if(!canvas)throw Error('Missing native card Canvas');
     const displayed=await captureNativeViewImage(candidate);if(!displayed)throw Error('Missing committed native card');
     const rendered=await SkiaViewApi.makeImageSnapshotAsync(canvas.nativeId);
     const sample={width:1,height:1,colorType:ColorType.RGBA_8888,alphaType:AlphaType.Unpremul};
     const dpr=PixelRatio.get(),wanted=output.readPixels(Math.round(120*dpr),Math.round(10*dpr),sample),shown=displayed.readPixels(Math.round(120*dpr),Math.round((keys.indexOf(key)*70+10)*dpr),sample);
     const canvasSample=rendered.readPixels(Math.round(120*dpr),Math.round(10*dpr),sample);rendered.dispose();
     displayed.dispose();if(!wanted||!shown||[0,1,2].some(c=>Math.abs(wanted[c]-shown[c])>32))throw Error('Native revision mismatch '+JSON.stringify({expanded,key,revision:next.revision,wanted:wanted?Array.from(wanted):null,shown:shown?Array.from(shown):null,canvas:canvasSample?Array.from(canvasSample):null}));
    }
    const a=await captureNativeViewImage(oracle),b=await captureNativeViewImage(candidate);if(!a||!b)throw Error('Missing native comparison snapshots');
    const info={width:a.width(),height:a.height(),colorType:ColorType.RGBA_8888,alphaType:AlphaType.Unpremul};
    const ap=a.readPixels(0,0,info),bp=b.readPixels(0,0,info);if(!ap||!bp||ap.length!==bp.length)throw Error('Native pixel shape mismatch');
    let total=0,changed=0;for(let i=0;i<ap.length;i+=4){let pixel=false;for(let c=0;c<4;c++){const d=Math.abs(ap[i+c]-bp[i+c]);total+=d;if(c<3&&d>32)pixel=true;}if(pixel)changed++;}
    const mae=total/ap.length/255,ratio=changed/(ap.length/4);results.push({expanded,mae,changedPixelRatio:ratio,dpr:PixelRatio.get(),source:'actual RN prefix and full view snapshots'});a.dispose();b.dispose();
    if(mae>.08||ratio>.03)throw Error('Native stable host pixels differ');
   }
   // Oracle cards remount by design; candidate's four instances survive all
   // slot/order changes. Count the candidate separately via its own callback.
   setResult(JSON.stringify({status:'PASS',results,candidateMounts:candidateMounts.current,limitations:'Fixture only; production optical and display frame acceptance separate'}));
   if(candidateMounts.current!==4)throw Error('Stable candidate remounted');
  }catch(error){setResult(JSON.stringify({status:'FAIL',error:String(error),results}));}
  finally{running.current=false;}
 }
 const candidateMounts=useRef(0);
 return <View style={{paddingTop:60}}>
  <View style={{flexDirection:'row',gap:8}}>
   <View ref={oracle} collapsable={false} style={{width,height,backgroundColor:'#d2dfff'}}><Legacy order={order} render={render}/></View>
   <View ref={candidate} collapsable={false} style={{width,height,backgroundColor:'#d2dfff'}}>{keys.map((key,index)=><View key={key} style={{position:'absolute',top:0,left:0,width,height,zIndex:key===state.expanded?10:1}}><FixtureCard name={key} index={index} state={state} canvasRef={ref=>{if(ref)canvases.current.set(key,ref);else canvases.current.delete(key);}} onPress={()=>{tapped.current=key;setResult('TAPPED '+key);}} onMount={()=>{candidateMounts.current++;}}/></View>)}</View>
  </View>
  <Pressable testID="home-capture-fixture-run" style={{height:48}} onPress={()=>void run()}><Text>Compare native capture hosts</Text></Pressable>
  <Text testID="home-capture-fixture-result">{result}</Text>
 </View>;
}
