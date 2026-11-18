import {expect,test} from 'vitest';
import {filterStorePublications,storeFacets,type Publication} from '../features/store/publicationViewModel';
const p:Publication={id:'a',app_id:'app',instance_id:'i',version_id:'v',name:'笔记',summary:'知识管理',features:[' 知识库 ','效率'],creator:'作者',url:null,available:true,payer_policy:'VISITOR',sponsor_period:'DAY',sponsor_limit_units:100,copy_url:'/copy',updated_at:'2026-11-18T00:00:00Z'};
test('real normalized features and availability drive store filters',()=>{
 const items=[p,{...p,id:'b',available:false,features:['效率']}];
 expect(storeFacets(items)).toEqual(['效率','知识库']);
 expect(filterStorePublications(items,{query:'',feature:'知识库',availability:'available'}).map(p=>p.id)).toEqual(['a']);
 expect(filterStorePublications(items,{query:'作者',feature:null,availability:'unavailable'}).map(p=>p.id)).toEqual(['b']);
 expect(filterStorePublications(items,{query:'不存在',feature:null,availability:'all'})).toEqual([]);
});
