import {createContext,useContext,useLayoutEffect,useMemo,useRef,useState,type PropsWithChildren} from 'react';
import {useBackdropCaptureContext} from '../../components/mobile/glass/BackdropCaptureProvider.native';
import {useLiveGlassBackdrop,type LiveBackdropContext,type CaptureLayer,type CaptureImageLoan} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import type {PublicationKey} from '../../components/mobile/glass/capturePublication';
import type {HomeCardKey,HomeCapturePlan} from './homeCardCaptureGraph';
type Entry={layer:CaptureLayer;key:PublicationKey;loan?:CaptureImageLoan};
type Input={value:LiveBackdropContext;signature:string;loans:CaptureImageLoan[];baseLayers:readonly CaptureLayer[]};
type Scope={topologyVersion:number;input(key:HomeCardKey):LiveBackdropContext;publish(id:string,layer:CaptureLayer|null,key:PublicationKey):void;registered(id:string,active:boolean):void};
const Context=createContext<Scope|null>(null);
export function useOptionalHomeCardCaptureScope(){return useContext(Context);}
export function useHomeCardCaptureScope(){const value=useContext(Context);if(!value)throw Error('HomeCardCaptureScope is required');return value;}
export function HomeCardCaptureScope({plan,children}:PropsWithChildren<{plan:HomeCapturePlan}>){
 const base=useLiveGlassBackdrop(),{coordinator}=useBackdropCaptureContext(),entries=useRef(new Map<string,Entry>()),inputs=useRef(new Map<HomeCardKey,Input>()),registered=useRef(new Set<string>());
 const [revision,refresh]=useState(0),[topologyVersion,setTopologyVersion]=useState(0);
 const planKey=JSON.stringify(plan.updates),previousPlan=useRef(planKey),version=useRef(0);
 const publications=useRef(new Map<string,PublicationKey>());
 useLayoutEffect(()=>{
  if(previousPlan.current===planKey||!plan.updates.every(row=>registered.current.has(row.id)))return;
  const next=coordinator.updateDependencies(plan.updates);previousPlan.current=planKey;version.current=next;setTopologyVersion(next);
 },[coordinator,planKey,revision]);
 useLayoutEffect(()=>()=>{for(const entry of entries.current.values())entry.loan?.release();for(const input of inputs.current.values())for(const loan of input.loans)loan.release();entries.current.clear();inputs.current.clear();},[]);
 useLayoutEffect(()=>{if(base.appState!=='active'){for(const input of inputs.current.values())for(const loan of input.loans)loan.release();inputs.current.clear();}},[base.appState]);
 const scope=useMemo<Scope>(()=>({
  topologyVersion,
  registered(id,active){if(active)registered.current.add(id);else registered.current.delete(id);refresh(n=>n+1);},
  publish(id,layer,key){
   const accepted=publications.current.get(id);
   if(key.topology!==version.current||(accepted&&key.topology===accepted.topology&&key.revision<accepted.revision))return;
   publications.current.set(id,key);
   const previous=entries.current.get(id);if(layer){const loan=layer.borrow?.();entries.current.set(id,{layer:{...layer,...(loan?{borrow:()=>loan.borrow()}: {})},key,loan});}else entries.current.delete(id);
   previous?.loan?.release();refresh(n=>n+1);
  },
  input(cardKey){
   const card=plan.cards.find(row=>row.key===cardKey)!;
   if(base.appState!=='active')return {...base,layers:[],nodeIds:[...card.inputIds]};
   const prior=card.inputIds.filter(id=>!base.nodeIds.includes(id)),available=prior.map(id=>entries.current.get(id));
   const previous=inputs.current.get(cardKey);
   if(available.some(entry=>!entry||entry.key.topology!==topologyVersion))return {...(previous?.value??base),nodeIds:[...card.inputIds]};
   const layers=[...base.layers,...available.map(entry=>entry!.layer)];
   const signature=JSON.stringify([topologyVersion,card.inputIds,base.captureRevision,...available.map(entry=>entry!.key.revision)]);
   if(previous?.signature===signature&&previous.baseLayers.length===base.layers.length&&previous.baseLayers.every((layer,index)=>layer===base.layers[index]))return previous.value;
   const loans:CaptureImageLoan[]=[];
   const borrowed=layers.map(layer=>{const loan=layer.borrow?.();if(loan)loans.push(loan);return {...layer,...(loan?{borrow:()=>loan.borrow()}: {})};});
   const value={...base,nodeIds:[...card.inputIds],layers:borrowed,revision,captureRevision:revision};
   inputs.current.set(cardKey,{value,signature,loans,baseLayers:base.layers});if(previous)for(const loan of previous.loans)loan.release();return value;
  },
 }),[base,planKey,revision,topologyVersion]);
 return <Context.Provider value={scope}>{children}</Context.Provider>;
}
