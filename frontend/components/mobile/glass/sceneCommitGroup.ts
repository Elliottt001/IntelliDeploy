export type SceneCommitGroup=ReturnType<typeof createSceneCommitGroup>;
/** Tracks source image submissions inside one actual RN capture root. */
export function createSceneCommitGroup(onDirty:()=>void){
 const pending=new Set<symbol>(),waiters=new Set<()=>void>();
 const flush=()=>{if(!pending.size){for(const resolve of waiters)resolve();waiters.clear();}};
 return {
  begin(){const token=Symbol();pending.add(token);onDirty();let done=false;return()=>{if(done)return;done=true;pending.delete(token);flush();};},
  wait():Promise<void>{return pending.size?new Promise(resolve=>waiters.add(resolve)):Promise.resolve();},
  cancel(){pending.clear();flush();},
 };
}
