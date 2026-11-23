import {expect,test,vi} from 'vitest';
import {createCaptureImageOwner,createPublicationFence} from '../components/mobile/glass/capturePublication';
test('completed revisions do not let an older capture re-enter the commit pipeline',async()=>{
 const fence=createPublicationFence();
 for(let revision=1;revision<=50;revision++){const key={topology:1,revision};const ready=fence.wait(key);fence.commit(key);expect(await ready).toBe('committed');}
 expect(await fence.wait({topology:1,revision:1})).toBe('cancelled');
});
test('waits for the exact submitted publication and cancels uncommitted work',async()=>{
 const fence=createPublicationFence(),key={topology:1,revision:2};let committed=false;
 const pending=fence.wait(key).then(result=>{committed=result==='committed';return result;});
 fence.commit({topology:0,revision:2});await Promise.resolve();expect(committed).toBe(false);
 fence.commit(key);expect(await pending).toBe('committed');
 const cancelled=fence.wait({topology:2,revision:3});fence.cancel();
 expect(await cancelled).toBe('cancelled');fence.commit({topology:2,revision:3});
 expect(await fence.wait({topology:2,revision:3})).toBe('cancelled');
});
test('retains a retired native image until its asynchronous reader releases it',()=>{
 const owner=createCaptureImageOwner(),image={dispose:vi.fn()};owner.adopt(image);
 const first=owner.borrow(image),second=owner.borrow(image);owner.retire(image);
 expect(image.dispose).not.toHaveBeenCalled();first.release();first.release();
 expect(image.dispose).not.toHaveBeenCalled();second.release();
 expect(image.dispose).toHaveBeenCalledTimes(1);owner.retire(image);owner.dispose();
 expect(image.dispose).toHaveBeenCalledTimes(1);expect(()=>owner.borrow(image)).toThrow();
});
test('page disposal retires borrowed images without invalidating an in-flight reader',()=>{
 const owner=createCaptureImageOwner(),image={dispose:vi.fn()};owner.adopt(image);const read=owner.borrow(image);
 owner.dispose();expect(image.dispose).not.toHaveBeenCalled();read.release();expect(image.dispose).toHaveBeenCalledTimes(1);
 expect(()=>owner.adopt({dispose(){}})).toThrow();
});
test('a displayed layer can lend its retained image after the producer retires it',()=>{
 const owner=createCaptureImageOwner(),image={dispose:vi.fn()};owner.adopt(image);const displayed=owner.borrow(image);
 owner.retire(image);const reader=displayed.borrow();displayed.release();expect(image.dispose).not.toHaveBeenCalled();
 reader.release();expect(image.dispose).toHaveBeenCalledTimes(1);
});
