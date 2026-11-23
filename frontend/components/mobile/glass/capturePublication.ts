export type PublicationKey=Readonly<{topology:number;revision:number}>;
export type PublicationOutcome='committed'|'cancelled';
const id=(key:PublicationKey)=>`${key.topology}:${key.revision}`;

/** A publication is ready only after its actual view/scene commits. */
export function createPublicationFence(){
 const pending=new Map<string,(outcome:PublicationOutcome)=>void>();
 let last:{key:PublicationKey;outcome:PublicationOutcome}|null=null;
 const compare=(a:PublicationKey,b:PublicationKey)=>a.topology-b.topology||a.revision-b.revision;
 const finish=(key:PublicationKey,outcome:PublicationOutcome)=>{
  if(last&&compare(key,last.key)<0)return;
  last={key,outcome};
  for(const [name,resolve] of pending){
   const [topology,revision]=name.split(':').map(Number);const delta=compare({topology,revision},key);
   if(delta<=0){resolve(delta===0?outcome:'cancelled');pending.delete(name);}
  }
 };
 return {
  wait(key:PublicationKey):Promise<PublicationOutcome>{
   const name=id(key);if(last&&compare(key,last.key)<=0)return Promise.resolve(compare(key,last.key)===0?last.outcome:'cancelled');
   return new Promise(resolve=>{const previous=pending.get(name);pending.set(name,value=>{previous?.(value);resolve(value);});});
  },
  commit(key:PublicationKey){if(last&&compare(key,last.key)<=0)return;finish(key,'committed');},
  cancel(){for(const name of [...pending.keys()]){const [topology,revision]=name.split(':').map(Number);finish({topology,revision},'cancelled');}},
 };
}

/** The capture owner retires images; asynchronous UI readers release borrows. */
export function createCaptureImageOwner<T extends {dispose():void}>(){
 const entries=new Map<T,{readers:number;retired:boolean}>();let disposed=false;
 const releaseIfUnused=(image:T)=>{const entry=entries.get(image);if(entry?.retired&&!entry.readers){entries.delete(image);image.dispose();}};
 const loan=(image:T,entry:{readers:number;retired:boolean})=>{
  entry.readers++;let released=false;
  return {image,release(){if(released)return;released=true;entry.readers--;releaseIfUnused(image);},borrow(){if(released)throw Error('Capture image loan is released');return loan(image,entry);}};
 };
 return {
  adopt(image:T){if(disposed)throw Error('Capture image owner is disposed');if(entries.has(image))throw Error('Capture image already owned');entries.set(image,{readers:0,retired:false});},
  borrow(image:T){const entry=entries.get(image);if(!entry||entry.retired)throw Error('Cannot borrow a retired or unowned capture');return loan(image,entry);},
  retire(image:T){const entry=entries.get(image);if(!entry)return;entry.retired=true;releaseIfUnused(image);},
  dispose(){disposed=true;for(const [image,entry] of entries){entry.retired=true;releaseIfUnused(image);}},
 };
}
