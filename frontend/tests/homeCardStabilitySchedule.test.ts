import {expect,test} from 'vitest';
import {dueHomeCheckpoints} from '../scripts/home-card-stability-schedule.mjs';
test('catches up missed background checkpoints after a long UI operation',()=>{
 expect(dueHomeCheckpoints(580,0,false)).toEqual({backgroundsDue:3,restartDue:false});
 expect(dueHomeCheckpoints(960,3,false)).toEqual({backgroundsDue:2,restartDue:true});
 expect(dueHomeCheckpoints(1210,5,true)).toEqual({backgroundsDue:0,restartDue:false});
});
