import {expect,test} from 'vitest';
import {homeCardCapturePlan} from '../features/home/homeCardCaptureGraph';
const base=['page-atmosphere','home-content-prefix'];
test('moves expanded paint last while retaining original stable layout slots',()=>{
 const plan=homeCardCapturePlan('store',base);
 expect(plan.order).toEqual(['products','community','profile','store']);
 expect(plan.cards.map(c=>[c.key,c.slot])).toEqual([['store',0],['products',1],['community',2],['profile',3]]);
 expect(plan.cards[0].inputIds).toEqual([...base,'home-card-prefix:products','home-card-prefix:community','home-card-prefix:profile']);
 expect(plan.cards.map(c=>c.zIndex)).toEqual([10,1,1,1]);
});
test('retains old order when closed and excludes current artwork from its own optical input',()=>{
 const plan=homeCardCapturePlan(null,base);
 expect(plan.order).toEqual(['store','products','community','profile']);
 expect(plan.cards[0].inputIds).toEqual(base);
 expect(plan.cards[1].inputIds).toEqual([...base,'home-card-prefix:store']);
 expect(plan.updates.find(u=>u.id==='home-card-prefix:store')?.dependencies).toEqual([...base,'home-control:store']);
 expect(plan.updates.find(u=>u.id==='home-control:store')?.dependencies).toEqual(base);
});
test.each(['store','products','community','profile'] as const)('has no current or later feedback when %s is expanded',key=>{
 const plan=homeCardCapturePlan(key,base);
 for(const card of plan.cards){
  expect(card.inputIds).not.toContain(card.captureId);expect(card.inputIds).not.toContain(card.controlId);
  for(const later of plan.order.slice(plan.order.indexOf(card.key)+1))expect(card.inputIds).not.toContain('home-card-prefix:'+later);
 }
});

test.each(['home-card-prefix:store','home-card-prefix:profile','home-control:products','home-footer-prefix'])('rejects owned/later %s injected as an earlier base input',id=>{
 expect(()=>homeCardCapturePlan(null,[...base,id])).toThrow('home capture base');
});
