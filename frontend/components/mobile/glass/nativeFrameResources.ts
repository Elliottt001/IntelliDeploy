type Resource = {dispose():void};

// Frame-scoped ownership of native factory results. Returned HostObjects remain
// original objects (no proxy crosses JSI); only factory calls are intercepted.
export function nativeFrameResources<T extends object>(api:T){
 'worklet';
 const owned=new Set<Resource>(),seen=new WeakSet<Resource>(),disposed=new WeakSet<Resource>(),wrappers=new WeakMap<object,object>();
 let created=0,released=0;
 const wrap=(target:object):object=>{
  const prior=wrappers.get(target);if(prior)return prior;
  const proxy=new Proxy(target,{get(value,key){
   const item=Reflect.get(value,key,value);
   if(typeof item==='function')return (...args:unknown[])=>{
    const result=Reflect.apply(item,value,args) as Resource|null;
    if(result&&typeof result.dispose==='function'&&!seen.has(result)){seen.add(result);owned.add(result);created++;}
    return result;
   };
   if(item&&typeof item==='object'&&typeof item.dispose!=='function')return wrap(item);
   return item;
  }});
  wrappers.set(target,proxy);return proxy;
 };
 const release=(value:Resource|null|undefined)=>{
  if(!value||disposed.has(value))return;
  disposed.add(value);owned.delete(value);value.dispose();if(seen.has(value))released++;
 };
 return {api:wrap(api) as T,release,retain(value:Resource){owned.delete(value);},finish(){
  for(const value of owned)release(value);
  // `live` here is the temporary frame owner, not process-wide native memory.
  return {created,released,live:owned.size};
 }};
}

export type ResourceKind = 'image'|'path'|'shader'|'picture'|'surface'|'paint'|'matrix';
type Entry<T> = {value:T;kind:ResourceKind;bytes:number|null;readers:number;cached:boolean};

/** Budgets idle cache entries; active borrows can exceed it but remain visible in the report. */
export function createRetainedResourceBudget(maxEntries:number,maxBytes:number,unknownCharge:number){
 const cache=new Map<string,Entry<Resource>>(),live=new Set<Entry<Resource>>();
 let created=0,released=0;
 const charge=(entry:Entry<Resource>)=>entry.bytes??unknownCharge;
 const releaseUnused=(entry:Entry<Resource>)=>{
  if(entry.cached||entry.readers||!live.delete(entry))return;
  entry.value.dispose();released++;
 };
 const trim=()=>{
  let bytes=0;for(const entry of cache.values())bytes+=charge(entry);
  for(const [key,entry] of cache){
   if(cache.size<=maxEntries&&bytes<=maxBytes)break;
   if(entry.readers)continue;
   cache.delete(key);entry.cached=false;bytes-=charge(entry);releaseUnused(entry);
  }
 };
 return {
  acquire<T extends Resource>(key:string|null,kind:ResourceKind,bytes:number|null,make:()=>T){
   let entry=(key===null?undefined:cache.get(key)) as Entry<T>|undefined;
   if(!entry){entry={value:make(),kind,bytes,readers:0,cached:key!==null};live.add(entry);created++;}
   const leased=entry;
   if(key!==null){cache.delete(key);cache.set(key,leased);}
   leased.readers++;trim();
   let releasedLoan=false;
   return {value:leased.value,release(){if(releasedLoan)return;releasedLoan=true;leased.readers--;releaseUnused(leased);trim();}};
  },
  clear(){for(const entry of cache.values()){entry.cached=false;releaseUnused(entry);}cache.clear();},
  snapshot(){
   let knownBytes=0,unknown=0,borrowed=0,chargedBytes=0;
   const byKind:Partial<Record<ResourceKind,number>>={};
   for(const entry of live){
    byKind[entry.kind]=(byKind[entry.kind]??0)+1;
    if(entry.bytes===null)unknown++;else knownBytes+=entry.bytes;
    borrowed+=entry.readers;chargedBytes+=charge(entry);
   }
   return {created,released,live:live.size,knownBytes,totalBytes:unknown?null:knownBytes,unknown,borrowed,chargedBytes,byKind,
    cacheEntries:cache.size,maxEntries,maxBytes,unknownCharge};
  },
 };
}
