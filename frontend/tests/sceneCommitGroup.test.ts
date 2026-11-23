import {expect,test} from 'vitest';
import {createSceneCommitGroup} from '../components/mobile/glass/sceneCommitGroup';
test('capture waits for every actual scene submission including a newer concurrent request',async()=>{
 const group=createSceneCommitGroup(()=>{}),first=group.begin(),second=group.begin();let ready=false;
 const waiting=group.wait().then(()=>{ready=true;});first();await Promise.resolve();expect(ready).toBe(false);
 const third=group.begin();second();await Promise.resolve();expect(ready).toBe(false);third();await waiting;expect(ready).toBe(true);
});
test('page teardown resolves pending capture waits without retaining callbacks',async()=>{
 const group=createSceneCommitGroup(()=>{});const finish=group.begin();const waiting=group.wait();group.cancel();await waiting;finish();await group.wait();
});
