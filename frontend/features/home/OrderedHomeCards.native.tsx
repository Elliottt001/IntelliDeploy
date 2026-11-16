import {Children,useLayoutEffect,type ReactElement} from 'react';
import {View} from 'react-native';
import {LiveGlassBackdrop} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import type {OrderedHomeCardsProps} from './OrderedHomeCards';
import {useBackdropInvalidation} from '../../components/mobile/glass/useBackdropInvalidation.native';

function OrderedCardCapture({captureId,dependencies,underlay,children,revision,height}:{captureId:string;dependencies:readonly string[];underlay:ReactElement;children:ReactElement|null;revision:string;height:number}){
 const invalidation=useBackdropInvalidation(captureId);
 useLayoutEffect(()=>invalidation.contentCommitted(),[invalidation,revision]);
 return <LiveGlassBackdrop captureId={captureId} additionalDependencies={dependencies} underlay={underlay} interactiveUnderlay captureStyle={{height,bottom:undefined}}>{children}</LiveGlassBackdrop>;
}
// Source card slots retain 70pt flow spacing; expanded z10 paints after z1.
// Capture each actual preceding RN card (including its glyphs, data and optics)
// exactly once. Current card is rendered against the parent prefix and cannot
// consume its own capture. Bounds include the195pt source artwork overflow.
export function OrderedHomeCards({children,expandedKey,style}:OrderedHomeCardsProps){
 const cards=Children.toArray(children) as ReactElement<{card:{key:string}}>[];
 const order=cards.map((card,index)=>({card,index})).sort((a,b)=>Number(a.card.props.card.key===expandedKey)-Number(b.card.props.card.key===expandedKey));
 const paint=(index:number):ReactElement|null=>{
  const entry=order[index];if(!entry)return null;
  const underlay=<View style={{position:'absolute',top:entry.index*70,left:0,right:0}}>{entry.card}</View>;
  const captureId=`home-card-prefix:${entry.card.props.card.key}`;
  const priorControls=order.slice(0,index).map(item=>`home-control:${item.card.props.card.key}`);
  return <OrderedCardCapture captureId={captureId} dependencies={priorControls} underlay={underlay} revision={`${expandedKey}:${entry.index}`} height={cards.length*70+125}>{paint(index+1)}</OrderedCardCapture>;
 };
 return <View style={[style,{height:cards.length*70,overflow:'visible'}]}>{paint(0)}</View>;
}
