import pathlib,subprocess,os,json,hashlib,sys,re,urllib.request,urllib.parse
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--phase',choices=['before','after'],required=True);parser.add_argument('--round',type=int,choices=[1,2,3],required=True)
parser.add_argument('--output-root',required=True);parser.add_argument('--source-repo',required=True);parser.add_argument('--credential-root',required=True)
parser.add_argument('--device',choices=['emulator-5580'],required=True)
args=parser.parse_args()
repo=pathlib.Path(__file__).resolve().parents[2];root=pathlib.Path(args.credential_root).resolve()

env={**os.environ,'MOBILE_RUN_ROOT':str(root),'MOBILE_MAESTRO':str(repo/'.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/tools/maestro/bin/maestro')}
adb=os.environ.get('MOBILE_ADB','adb')
scene='home';phase=args.phase;trial=args.round;output=pathlib.Path(args.output_root).resolve()/phase/('round-'+str(trial));output.mkdir(parents=True,exist_ok=False)
old=repo/'.superpowers/sdd/2026-11-19-mobile-completion'
setup=repo/'frontend/.maestro/home-card-display-setup.yaml'
flow=repo/'frontend/.maestro/home-card-display-input.yaml'
def call(args,**kwargs):
 retries=3 if args[:4]==[adb,'-s','emulator-5580','pull'] else 1
 for attempt in range(retries):
  result=subprocess.run(args,**kwargs)
  if retries>1 and result.returncode!=0:(output/('transfer-error-'+str(attempt)+'.log')).write_bytes(result.stderr if isinstance(result.stderr,bytes) else (result.stderr or '').encode())
  if result.returncode==0:
   if retries==1:return result
   target=pathlib.Path(args[-1])
   if target.is_file() and target.stat().st_size>0:return result
   result.returncode=1
  if retries>1 and attempt<retries-1:subprocess.run([adb,'-s','emulator-5580','wait-for-device'],timeout=30,check=True)
  if attempt==retries-1:
   if result.stderr:(output/'last-command-error.log').write_bytes(result.stderr if isinstance(result.stderr,bytes) else result.stderr.encode())
   result.check_returncode()
call(['node',str(repo/'frontend/scripts/run-native-acceptance.mjs'),'--device','emulator-5580','--flow',str(setup),'--output',str(output/'setup')],env=env,capture_output=True)
source_repo=pathlib.Path(args.source_repo).resolve()
files=sorted(set(subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','frontend/components','frontend/screens','frontend/features','frontend/services','frontend/design','frontend/theme','frontend/app'],cwd=repo,text=True).splitlines()))
files=[f for f in files if (source_repo/f).is_file()]
identity={'device':'emulator-5580','build':subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo,text=True).strip()+'-working-tree','configuration':'Debug','refreshHz':60.000004,'viewport':{'width':320,'height':640},'density':160,'gpu':'SwiftShader','dataMode':'controlled-job-fixture-real-api','sourceRoot':str(source_repo),'sourceFilesSha256':{f:hashlib.sha256((source_repo/f).read_bytes()).hexdigest() for f in files}}
package=subprocess.check_output([adb,'-s','emulator-5580','shell','pm','path','cn.elliotttzhang.intellideploy'],text=True).strip().removeprefix('package:')
call([adb,'-s','emulator-5580','pull',package,str(output/'installed.apk')],capture_output=True)
bundle=subprocess.check_output([adb,'-s','emulator-5580','exec-out','run-as','cn.elliotttzhang.intellideploy','cat','files/BridgelessReactNativeDevBundle.js'])
if not bundle:raise RuntimeError('No actual app bundle for provenance')
identity['runtimeBundleSha256']=hashlib.sha256(bundle).hexdigest();identity['runtimeUsesProductGpuCanvas']=b'ProductGpuCanvas' in bundle
if scene=='products' and identity['runtimeUsesProductGpuCanvas']!=(phase=='after'):raise RuntimeError('Actual loaded bundle does not match the requested product render version')
(output/'runtime-bundle.js').write_bytes(bundle)
identity['runtimeUsesStableHomeCards']=b'HOME_CARD_RENDER_VERSION_STABLE_1' in bundle
map_match=re.search(rb'//# sourceMappingURL=([^\n]+)',bundle)
if not map_match:raise RuntimeError('Actual bundle has no source map locator')
map_url=map_match.group(1).decode().replace('10.0.2.2','127.0.0.1')
parsed=urllib.parse.urlsplit(map_url)
if parsed.hostname!='127.0.0.1' or parsed.port!=8081:raise RuntimeError('Unexpected source-map host')
served_bundle=urllib.request.urlopen(map_url.replace('.map?','.bundle?'),timeout=60).read()
strip_locator=lambda value:re.sub(rb'//[#@] source(?:Mapping)?URL=[^\n]*',b'',value).strip()
identity['servedBundleMatchesActual']=strip_locator(bundle)==strip_locator(served_bundle)
source_map=json.load(urllib.request.urlopen(map_url.replace('excludeSource=true','excludeSource=false'),timeout=60))
expected_home_hash=hashlib.sha256((source_repo/'frontend/features/home/OrderedHomeCards.native.tsx').read_bytes()).hexdigest()
home_sources=[content for path,content in zip(source_map['sources'],source_map.get('sourcesContent',[])) if path.endswith('features/home/OrderedHomeCards.native.tsx')]
identity['homeSourceMapMatchesSnapshot']=len(home_sources)==1 and bool(home_sources[0]) and hashlib.sha256(home_sources[0].encode()).hexdigest()==expected_home_hash
identity['runtimeSourceVerified']=identity['runtimeUsesStableHomeCards']==(phase=='after') and identity['servedBundleMatchesActual'] and identity['homeSourceMapMatchesSnapshot']
if not identity['runtimeSourceVerified']:raise RuntimeError('Actual home module does not match source phase')
identity['captureStartedAt']=__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat();identity['nativeApkSha256']=hashlib.sha256((output/'installed.apk').read_bytes()).hexdigest();identity['inputSha256']=hashlib.sha256(flow.read_bytes()).hexdigest();(output/'identity.json').write_text(json.dumps(identity,indent=2)+'\n')
warm=output/'warmup.yaml';warm.write_text(__import__('re').sub(r'times: \d+', 'times: 2', flow.read_text(), count=1))
call(['node',str(repo/'frontend/scripts/run-native-acceptance.mjs'),'--device','emulator-5580','--flow',str(warm),'--output',str(output/'warmup')],env=env,capture_output=True)
identity['warmupInputSha256']=hashlib.sha256(warm.read_bytes()).hexdigest();(output/'identity.json').write_text(json.dumps(identity,indent=2)+'\n')
call([adb,'-s','emulator-5580','logcat','-c'])
remote='/data/misc/perfetto-traces/'+scene+'-'+phase+'-'+str(trial)+'.pftrace'
with (output/'capture.log').open('wb') as log:
 trace=subprocess.Popen([adb,'-s','emulator-5580','shell','perfetto','--txt','-c','-','-o',remote],stdin=subprocess.PIPE,stdout=log,stderr=log)
 config=repo/'frontend/native-tests/android/home-card-frames.pbtxt'
 trace.stdin.write(config.read_bytes());trace.stdin.close()
 driver=subprocess.run(['node',str(repo/'frontend/scripts/run-native-acceptance.mjs'),'--device','emulator-5580','--flow',str(flow),'--output',str(output/'input')],env=env,capture_output=True)
 trace.wait(timeout=int(__import__('re').search(r'duration_ms: (\d+)',config.read_text()).group(1))/1000+75)
 if trace.returncode or 'Wrote ' not in (output/'capture.log').read_text():raise RuntimeError('Perfetto did not finish writing a trace')
call([adb,'-s','emulator-5580','pull',remote,str(output/'display.pftrace')],capture_output=True)
with (output/'spans.log').open('wb') as log:call([adb,'-s','emulator-5580','logcat','-d','-s','ReactNativeJS:I'],stdout=log)
call(['node',str(repo/'frontend/scripts/normalize-android-frame-timeline.mjs'),'--trace',str(output/'display.pftrace'),'--processor',str(repo/'.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/trace_processor'),'--identity',str(output/'identity.json'),'--spans',str(output/'spans.log'),'--output',str(output/'frames.json')],capture_output=True)
result=json.loads((output/'frames.json').read_text());report={k:v for k,v in result.get('motion',{}).get('report',{}).items() if k!='identity'};print(json.dumps({'scene':scene,'phase':phase,'round':trial,'inputExitCode':driver.returncode,'motionReport':report}),flush=True)
identity['sourceUnchangedAfterCapture']=all(hashlib.sha256((source_repo/f).read_bytes()).hexdigest()==digest for f,digest in identity['sourceFilesSha256'].items());(output/'identity.json').write_text(json.dumps(identity,indent=2)+'\n')

identity['bundleUnchangedAfterCapture']=hashlib.sha256(subprocess.check_output([adb,'-s','emulator-5580','exec-out','run-as','cn.elliotttzhang.intellideploy','cat','files/BridgelessReactNativeDevBundle.js'])).hexdigest()==identity['runtimeBundleSha256']
identity['configSha256']=hashlib.sha256(config.read_bytes()).hexdigest();identity['dataLossStats']=result.get('identity',{}).get('dataLossStats',[])
(output/'manifest.json').write_text(json.dumps({'phase':phase,'round':trial,'identity':identity,'driverExitCode':driver.returncode,'motion':result.get('motion'),'traceBytes':(output/'display.pftrace').stat().st_size},indent=2)+'\n')
