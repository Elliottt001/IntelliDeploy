import {createContext,useContext,useLayoutEffect,useRef,type PropsWithChildren} from 'react';
import {View,Animated,Platform,StyleSheet,type StyleProp,type ViewStyle} from 'react-native';
import {sourceRouteNodes} from '../../design/sourceControlMotionEvidence';
import {RouteSnapshotView,type RouteSnapshot,measureRouteNode} from './sourceRouteSnapshot';
export type SharedBounds={x:number;y:number;width:number;height:number};
export type SharedNode={key:string;sourceNodeId:string;ref:React.RefObject<View|null>;live:boolean};
export type SharedPresentation={key:string;sourceNodeId:string;snapshot:RouteSnapshot;bounds:SharedBounds};
export type LiveRoutePresentation={
 from:string;to:string;sourceBounds:ReadonlyMap<string,SharedBounds>;targetBounds:ReadonlyMap<string,SharedBounds>;
 offset:{x:number;y:number};smart:boolean;progress:Animated.Value;
};
export const NativeLiveRouteContext=createContext<{
 register(node:SharedNode):()=>void;setLayout(node:SharedNode,bounds:SharedBounds):void;presentation:LiveRoutePresentation|null;
}|null>(null);
export const SharedRouteContext=createContext<{
 register:(node:SharedNode)=>()=>void;previous:readonly SharedPresentation[];progress:number;smart:boolean;
}>({register:()=>()=>{},previous:[],progress:1,smart:false});
export function SourceRouteNode({sourceNodeId,style,children,testID,ghost=false,presentation,captureHeight,contentHeight}:{sourceNodeId:string;captureHeight?:number;contentHeight?:ViewStyle['height'];style?:StyleProp<ViewStyle>;testID?:string;ghost?:boolean;presentation?:SharedPresentation}&PropsWithChildren){
 const metadata=sourceRouteNodes[sourceNodeId as keyof typeof sourceRouteNodes];
 const context=useContext(SharedRouteContext),ref=useRef<View>(null),bounds=useRef<SharedBounds|null>(null);
 const native=useContext(NativeLiveRouteContext);
 const key=metadata?.key??sourceNodeId;
 const node=useRef<SharedNode|null>(null);
 if(node.current?.sourceNodeId!==sourceNodeId||node.current.live===ghost)node.current={key,sourceNodeId,ref,live:!ghost};
 useLayoutEffect(()=>metadata?(native?native.register(node.current!):context.register(node.current!)):undefined,[native?.register,context.register,key,sourceNodeId,ghost]);
 const previous=presentation??context.previous.find(node=>node.key===key),t=context.progress;
 const initial=bounds.current;
 // Root matrices are actual measured source presentations; no design-size
 // viewport translation or cross-page scale assumption is substituted.
 const layout=StyleSheet.flatten(style)??{};
 const bounded=!!captureHeight||layout.height!==undefined||layout.minHeight!==undefined||(layout.top!==undefined&&layout.bottom!==undefined);
 if(native){
  const presentation=native.presentation;
  const route=metadata?.pageRoot==='845:3479'?'/chatbot':metadata&&['270:26263','188:16287','188:16759','266:21147','268:22904','268:23238','268:23572','268:23906'].includes(metadata.pageRoot)?'/':undefined;
  const allowed=key===sourceRouteNodes['270:26267'].key||key===sourceRouteNodes['845:3530'].key;
  const source=presentation?.sourceBounds.get(key),target=presentation?.targetBounds.get(key);
  const incoming=route===presentation?.to;
  const participating=allowed&&presentation&&source&&(incoming||route===presentation.from);
  const shift=participating?(presentation.smart&&target?{x:source.x-target.x,y:source.y-target.y}:presentation.offset):null;
  const transforms=shift&&presentation?[
   {translateX:presentation.progress.interpolate({inputRange:[0,1],outputRange:incoming?[shift.x,0]:[0,-shift.x],extrapolate:'extend'})},
   {translateY:presentation.progress.interpolate({inputRange:[0,1],outputRange:incoming?[shift.y,0]:[0,-shift.y],extrapolate:'extend'})},
  ]:undefined;
  // Measure the fixed layout host, not its animated child presentation.
  return <View ref={ref} collapsable={false} testID={testID} pointerEvents={ghost?'none':'box-none'} accessibilityElementsHidden={ghost} style={[style,captureHeight?{height:captureHeight}:undefined]} onLayout={allowed?()=>{const owner=node.current!;void measureRouteNode(ref).then(value=>{if(value){bounds.current=value;native.setLayout(owner,value);}});}:undefined}>
   <Animated.View testID={testID?testID+'-live':undefined} pointerEvents={ghost?'none':'box-none'} style={[{height:contentHeight,flexGrow:contentHeight===undefined&&bounded?1:0,flexShrink:contentHeight===undefined&&bounded?1:0,alignSelf:'stretch',flexDirection:layout.flexDirection,alignItems:layout.alignItems,justifyContent:layout.justifyContent,gap:layout.gap,rowGap:layout.rowGap,columnGap:layout.columnGap},transforms?{transform:transforms}:undefined]}>{children}</Animated.View>
  </View>;
 }
 const old=previous?.bounds;
 const transform=context.smart&&old&&initial&&!ghost?[{translateX:(old.x-initial.x)*(1-t)},{translateY:(old.y-initial.y)*(1-t)},{scaleX:1+(old.width/Math.max(initial.width,1)-1)*(1-t)},{scaleY:1+(old.height/Math.max(initial.height,1)-1)*(1-t)}]:undefined;
 return <Animated.View ref={ref} collapsable={false} testID={testID} pointerEvents={ghost?'none':'box-none'} accessibilityElementsHidden={ghost} style={[style,captureHeight?{height:captureHeight}:undefined,transform?{transform:[...(Array.isArray(layout.transform)?layout.transform:[]),...transform],transformOrigin:'left top'}:undefined]} onLayout={()=>{void measureRouteNode(ref).then(value=>{if(value)bounds.current=value;});}} {...(Platform.OS==='web'?{dataSet:{sourceSmartNode:key,sourceSmartId:sourceNodeId},...(ghost?{'aria-hidden':true}:{})}: {})}>
  <Animated.View pointerEvents={ghost?'none':'box-none'} style={{height:contentHeight,flexGrow:contentHeight===undefined&&bounded?1:0,flexShrink:contentHeight===undefined&&bounded?1:0,alignSelf:'stretch',flexDirection:layout.flexDirection,alignItems:layout.alignItems,justifyContent:layout.justifyContent,gap:layout.gap,rowGap:layout.rowGap,columnGap:layout.columnGap,opacity:context.smart?(ghost?0:Math.max(0,Math.min(1,t))):1}}>{children}</Animated.View>
  {context.smart&&previous&&<View pointerEvents="none" accessibilityElementsHidden style={{position:'absolute',inset:0,opacity:Math.max(0,Math.min(1,1-t))}}><RouteSnapshotView snapshot={previous.snapshot} x={0} y={0} width={initial?.width??old!.width} height={initial?.height??old!.height}/></View>}
 </Animated.View>;
}
