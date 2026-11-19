const sources=new Set(['android-frame-timeline','android-surfaceflinger-presented','ios-core-animation-presented','ios-metal-presented']);
const rank=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1]:null;
export function summarizeDisplayedFrames(events,identity={}){
 const missing=reason=>({status:'NOT_RUN',fps:null,p95IntervalMs:null,maxIntervalMs:null,samples:events.length,reason,identity});
 if(identity.dataLossStats?.some(stat=>stat.value>0))return missing('Trace contains lost data sequences');
 if(!sources.has(identity.source)) return missing('Source does not provide actual presented frames');
 if(!identity.device||!identity.build||!identity.tool||!Number.isFinite(identity.refreshHz)||identity.refreshHz<=0||!/^[a-f0-9]{64}$/.test(identity.traceHash??'')) return missing('Incomplete device/build/trace provenance');
 const times=events.map(event=>event.presentedAtMs);
 if(times.some((time,i)=>!Number.isFinite(time)||time<0||(i>0&&time<=times[i-1]))) throw Error('Invalid or unordered presented timestamps');
 if(times.length<2) return missing('No presented frame intervals');
 const durationMs=times.at(-1)-times[0];
 if(durationMs<10000) return missing('Trace duration below 10 seconds');
 const intervals=times.slice(1).map((time,i)=>time-times[i]);
 const fps=intervals.length*1000/durationMs;
 const p95IntervalMs=rank(intervals,0.95),maxIntervalMs=Math.max(...intervals);
 return {status:fps>=55&&p95IntervalMs<=33.4&&maxIntervalMs<100?'PASS':'FAIL',fps,p95IntervalMs,maxIntervalMs,samples:times.length,durationMs,identity};
}
export function summarizeMotionPresentedFrames(events,windows,identity={}){
 const base=summarizeDisplayedFrames(events,identity);
 const missing=reason=>({status:'NOT_RUN',fps:null,p95IntervalMs:null,maxIntervalMs:null,reason,identity});
 if(base.status==='NOT_RUN')return base;
 if(windows.some(w=>!Number.isFinite(w.startMs)||!Number.isFinite(w.endMs)||w.startMs<0||w.endMs<=w.startMs))throw Error('Invalid motion window');
 const merged=[];
 for(const window of [...windows].sort((a,b)=>a.startMs-b.startMs)){
  const previous=merged.at(-1);
  if(previous&&window.startMs<=previous.endMs)previous.endMs=Math.max(previous.endMs,window.endMs);
  else merged.push({...window});
 }
 const activeDurationMs=merged.reduce((sum,w)=>sum+w.endMs-w.startMs,0);
 if(activeDurationMs<10000)return missing('Verified motion activity below 10 seconds');
 const intervals=[],firstFrameLatencies=[];let samples=0,emptyMotionWindows=0,undersampledMotionWindows=0;
 for(const window of merged){
  const times=events.filter(e=>e.presentedAtMs>=window.startMs&&e.presentedAtMs<=window.endMs).map(e=>e.presentedAtMs);
  samples+=times.length;
  if(!times.length){emptyMotionWindows++;continue;}
  firstFrameLatencies.push(times[0]-window.startMs);
  if(times.length<2)undersampledMotionWindows++;
  for(let i=1;i<times.length;i++)intervals.push(times[i]-times[i-1]);
 }
 if(!intervals.length)return missing('No actual presented intervals inside verified motion activity');
 const sampledDurationMs=intervals.reduce((sum,ms)=>sum+ms,0);
 if(sampledDurationMs<10000)return missing('Actual presented interval coverage below 10 seconds');
 const fps=intervals.length*1000/sampledDurationMs;
 const p95IntervalMs=rank(intervals,0.95),maxIntervalMs=Math.max(...intervals),maxFirstFrameLatencyMs=Math.max(...firstFrameLatencies);
 return {status:!emptyMotionWindows&&!undersampledMotionWindows&&fps>=55&&p95IntervalMs<=33.4&&maxIntervalMs<100&&maxFirstFrameLatencyMs<100?'PASS':'FAIL',fps,p95IntervalMs,maxIntervalMs,maxFirstFrameLatencyMs,activeDurationMs,sampledDurationMs,samples,motionWindows:merged.length,emptyMotionWindows,undersampledMotionWindows,identity};
}
export function summarizeCaptureEvents(events){
 const types=new Set(['raf-requested','capture-started','capture-published','capture-discarded','capture-failed','capture-released','lease-acquired','lease-released']);
 if(events.some(event=>!types.has(event.type)||(event.durationMs!==undefined&&(!Number.isFinite(event.durationMs)||event.durationMs<0))||(event.liveResources!==undefined&&(!Number.isInteger(event.liveResources)||event.liveResources<0)))) throw Error('Invalid capture event');
 const count=type=>events.filter(event=>event.type===type).length;
 const durations=events.filter(event=>event.durationMs!==undefined).map(event=>event.durationMs);
 const resources=events.filter(event=>event.liveResources!==undefined).map(event=>event.liveResources);
 return {rafRequested:count('raf-requested'),captures:count('capture-started'),published:count('capture-published'),discarded:count('capture-discarded'),failed:count('capture-failed'),
 p50DurationMs:rank(durations,0.5),p95DurationMs:rank(durations,0.95),liveResources:resources.at(-1)??null,peakLiveResources:resources.length?Math.max(...resources):null};
}
export function parseSurfaceFlingerLatency(text){
 const lines=text.trim().split(/\r?\n/),period=Number(lines.shift());
 if(!Number.isFinite(period)||period<=0)throw Error('Invalid display refresh period');
 const events=[];
 for(const line of lines){
  if(!line.trim())continue;
  const fields=line.trim().split(/\s+/);
  if(fields.length!==3||fields.some(value=>!/^\d{1,19}$/.test(value)))throw Error('Invalid presentation fence row');
  // AOSP FrameTracker: desiredPresentTime, actualPresentTime, frameReadyTime.
  const actual=BigInt(fields[1]);
  if(actual===0n||actual===9223372036854775807n||BigInt(fields[2])===0n)continue;
  if(actual>9223372036854775807n)throw Error('Invalid presentation fence timestamp');
  events.push({presentedAtMs:Number(actual)/1e6});
 }
 return {refreshHz:1e9/period,events};
}
