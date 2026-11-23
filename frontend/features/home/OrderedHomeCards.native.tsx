import {Children,useLayoutEffect,useMemo,type ReactElement} from 'react';
import {View} from 'react-native';
import {LiveGlassBackdrop,useLiveGlassBackdrop} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import {useBackdropInvalidation} from '../../components/mobile/glass/useBackdropInvalidation.native';
import {HomeCardCaptureScope,useHomeCardCaptureScope} from './HomeCardCaptureScope.native';
import {homeCardCapturePlan,type HomeCardKey,type HomeCapturePlan} from './homeCardCaptureGraph';
import type {OrderedHomeCardsProps} from './OrderedHomeCards';

// The runtime marker identifies the loaded implementation in frame provenance.
export const homeCardRenderVersion='HOME_CARD_RENDER_VERSION_STABLE_1';
function StableCardHost({slot,card,height,expanded}:{slot:HomeCapturePlan['cards'][number];card:ReactElement;height:number;expanded:string|null}){
 const scope=useHomeCardCaptureScope(),invalidation=useBackdropInvalidation(slot.captureId);
 useLayoutEffect(()=>invalidation.contentCommitted(),[invalidation,card,expanded]);
 return <View pointerEvents="box-none" style={{position:'absolute',top:0,left:0,right:0,height,zIndex:slot.zIndex,overflow:'visible'}}>
  <LiveGlassBackdrop captureId={slot.captureId} input={scope.input(slot.key)} topologyVersion={scope.topologyVersion} dependenciesManagedExternally commitAware interactiveUnderlay
   additionalDependencies={[slot.controlId]} captureStyle={{height,bottom:undefined}}
   onCaptured={(layer,key)=>scope.publish(slot.captureId,layer,key)} onRegistrationChange={active=>scope.registered(slot.captureId,active)}
   underlay={<View pointerEvents="box-none" style={{position:'absolute',top:slot.slot*70,left:0,right:0}}>{card}</View>}/>
 </View>;
}
export function OrderedHomeCards({children,expandedKey,style}:OrderedHomeCardsProps){
 const cards=Children.toArray(children) as ReactElement<{card:{key:HomeCardKey}}>[];
 const base=useLiveGlassBackdrop(),baseKey=base.nodeIds.join('\0');
 const plan=useMemo(()=>homeCardCapturePlan(expandedKey as HomeCardKey|null,base.nodeIds),[expandedKey,baseKey]);
 const byKey=new Map(cards.map(card=>[card.props.card.key,card]));
 return <HomeCardCaptureScope plan={plan}><View style={[style,{height:cards.length*70,overflow:'visible'}]}>
  {plan.cards.map(slot=><StableCardHost key={slot.key} slot={slot} card={byKey.get(slot.key)!} height={cards.length*70+125} expanded={expandedKey}/>)}
 </View></HomeCardCaptureScope>;
}
