const sources=new Set(['android-frame-timeline','ios-core-animation-presented','ios-metal-presented']);
const rank=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1]:null;
export function summarizeDisplayedFrames(events,identity={}){
 const missing=reason=>({status:'NOT_RUN',fps:null,p95IntervalMs:null,maxIntervalMs:null,samples:events.length,reason,identity});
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
export function summarizeCaptureEvents(events){
 const types=new Set(['raf-requested','capture-started','capture-published','capture-discarded','capture-failed','lease-acquired','lease-released']);
 if(events.some(event=>!types.has(event.type)||(event.durationMs!==undefined&&(!Number.isFinite(event.durationMs)||event.durationMs<0))||(event.liveResources!==undefined&&(!Number.isInteger(event.liveResources)||event.liveResources<0)))) throw Error('Invalid capture event');
 const count=type=>events.filter(event=>event.type===type).length;
 const durations=events.filter(event=>event.durationMs!==undefined).map(event=>event.durationMs);
 const resources=events.filter(event=>event.liveResources!==undefined).map(event=>event.liveResources);
 return {rafRequested:count('raf-requested'),captures:count('capture-started'),published:count('capture-published'),discarded:count('capture-discarded'),failed:count('capture-failed'),
 p50DurationMs:rank(durations,0.5),p95DurationMs:rank(durations,0.95),liveResources:resources.at(-1)??null,peakLiveResources:resources.length?Math.max(...resources):null};
}
