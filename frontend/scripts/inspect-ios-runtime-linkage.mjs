import {spawnSync} from 'node:child_process';
import {existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const watched=new Set(['_TtC10RCTSwiftUI23RCTSwiftUIContainerView','_TtC10RCTSwiftUI18ContainerViewModel','_RCTSwiftUIContainerViewWrapper']);
export function duplicateRuntimeSymbols(images){
 const owners=new Map();
 for(const image of images)for(const symbol of new Set(image.symbols)){
  if(!owners.has(symbol))owners.set(symbol,[]);owners.get(symbol).push(image.path);
 }
 return [...owners].filter(([symbol,paths])=>watched.has(symbol)&&paths.length>1);
}
export function inspectLinkage(app){
 const result=spawnSync('/usr/libexec/PlistBuddy',['-c','Print :CFBundleExecutable',join(app,'Info.plist')],{encoding:'utf8'});
 if(result.status!==0)throw Error('Cannot read bundle executable');
 const binary=result.stdout.trim(),paths=[join(app,binary),join(app,binary+'.debug.dylib')];
 const frameworks=join(app,'Frameworks');
 if(existsSync(frameworks))for(const name of readdirSync(frameworks).filter(n=>n.endsWith('.framework')))paths.push(join(frameworks,name,name.replace('.framework','')));
 const images=paths.filter(existsSync).map(path=>{
  const nm=spawnSync('xcrun',['nm','-gjU',path],{encoding:'utf8',maxBuffer:32*1024*1024});
  if(nm.status!==0)throw Error('Could not inspect '+path);
  return {path,symbols:nm.stdout.trim().split('\n')};
 });
 return {images:images.map(i=>i.path),duplicates:duplicateRuntimeSymbols(images)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const report=inspectLinkage(resolve(process.argv[2]));console.log(JSON.stringify(report,null,2));process.exitCode=report.duplicates.length?1:0;
}
