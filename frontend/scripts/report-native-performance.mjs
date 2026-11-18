#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {summarizeDisplayedFrames,summarizeCaptureEvents} from './native-performance-metrics.mjs';
const argument=name=>{const index=process.argv.indexOf(name);if(index<0||!process.argv[index+1]) throw Error('Missing '+name);return resolve(process.argv[index+1]);};
const framesPath=argument('--frames');
const frames=JSON.parse(await readFile(framesPath,'utf8'));
if(frames.events.length){
 if(!frames.traceFile) throw Error('Trace file required');
 const bytes=await readFile(resolve(dirname(framesPath),frames.traceFile));
 if(createHash('sha256').update(bytes).digest('hex')!==frames.identity.traceHash) throw Error('Trace hash mismatch');
 if(frames.synthetic) throw Error('Synthetic data cannot be used for acceptance');
}
const captures=JSON.parse(await readFile(argument('--captures'),'utf8'));
const result={schema:1,displayFrames:summarizeDisplayedFrames(frames.events,frames.identity),captures:summarizeCaptureEvents(captures.events),captureDataMode:captures.dataMode??'unspecified'};
await writeFile(argument('--output'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
