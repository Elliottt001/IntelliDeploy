import {getSourceMotion} from '../../design/sourceMotionEvidence';
import type {HomeCardKey} from './homeContent';
import {homeFigmaEvidence} from './homeContent';
import {motionRecipe} from '../../design/runtime/motionRecipes';
import type {HomeCardMotionSlot} from './HomeCardMotion.native';
const cardRecipes=new Map<HomeCardKey,ReturnType<typeof motionRecipe>>();
export function getHomeCardMotion(key:HomeCardKey){
 let recipe=cardRecipes.get(key);
 if(!recipe){const target=homeFigmaEvidence.homeStateTargets.find(target=>target.card===key)!;
  const motion=getSourceMotion(target.interactionNodeId,'ON_HOVER',target.motionTargetNodeId);
  if(!motion)throw Error(`Missing home card source motion: ${key}`);
  recipe=motionRecipe(motion);cardRecipes.set(key,recipe);
 }
 return recipe;
}
export function getHomeCardMotionSlot(key:HomeCardKey,width:number):HomeCardMotionSlot{
 const card=homeFigmaEvidence.cards.find(card=>card.key===key)!;
 const target=homeFigmaEvidence.homeStateTargets.find(target=>target.card===key)!;
 return {key,width,closedHeight:card.closed.height,expandedHeight:card.expandedSurface.height,translateY:target.sourceY.expanded-target.sourceY.closed};
}
export function getHomeMiboMotion({avatarHovered=false,avatarPressed=false,avatarSourceNodeId,cloudPressed=false,cloudSourceNodeId,expandedCard}: {avatarHovered?:boolean;avatarPressed?:boolean;avatarSourceNodeId?:string;cloudPressed?:boolean;cloudSourceNodeId?:string;expandedCard?:HomeCardKey|null}){
 const owner=avatarHovered||avatarPressed||avatarSourceNodeId==='188:16338'?'188:16337'
  :cloudPressed||cloudSourceNodeId==='188:16981'||cloudSourceNodeId==='188:16759'?'188:16805'
  :({store:'268:22950',products:'268:23284',community:'268:23618',profile:'268:23952'} as Record<string,string>)[expandedCard??'']??'266:21193';
 return getSourceMotion(owner,'ON_CLICK');
}
