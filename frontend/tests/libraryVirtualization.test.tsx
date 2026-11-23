// @vitest-environment happy-dom
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,test,vi} from 'vitest';
import {ProductList} from '../features/products/ProductList';

const fixture=vi.hoisted(()=>({props:null as any,offset:0}));
vi.mock('react-native',async()=>{
 const web=await vi.importActual<any>('react-native-web');
 return {...web,FlatList:(props:any)=>{
  fixture.props=props;
  return createElement('div',null,props.ListHeaderComponent,props.data.length ? props.data.slice(fixture.offset,fixture.offset+props.initialNumToRender).map((item:any)=>
   createElement('div',{key:props.keyExtractor(item)},props.renderItem({item}))) : props.ListEmptyComponent,props.ListFooterComponent);
 }};
});
vi.mock('../features/products/ProductFolder',()=>({ProductArtwork:()=>null,ProductMessage:({children}:any)=>createElement('span',null,children)}));
const read=(path:string)=>readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'..',path),'utf8');

test('products and both library kinds delegate vertical scrolling to the row list',()=>{
 const list=read('features/products/ProductList.tsx');
 expect(list).toMatch(/<FlatList\b/);
 expect(list).not.toMatch(/items\.map\(/);
 expect(list).toContain('maintainVisibleContentPosition');
 for(const path of ['features/products/LibraryScreen.tsx','screens/app-gallery/AppGalleryScreen.tsx']) {
  const screen=read(path);
  expect(screen).toContain('renderScroll=');
  expect(screen).not.toMatch(/<ScrollView\b/);
 }
 const library=read('features/products/LibraryScreen.tsx');
 expect(library).toContain('phase1Api.listFavorites : phase1Api.listRecentApps');
 expect(library).toContain('应用暂不可用');
});

test('notifications keep their read action and time inside one keyed virtual list',()=>{
 const screen=read('screens/notifications/NotificationsScreen.tsx');
 expect(screen).toMatch(/<FlatList\b/);
 expect(screen).toContain('renderScroll=');
 expect(screen).not.toMatch(/rows\.map\(/);
 expect(screen).toContain('row.updatedAt');
 expect(screen).toContain('data.markRead(row.key)');
});


test('recycled product rows preserve IDs, availability and open/share actions',()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const items=Array.from({length:500},(_,index)=>({id:`app-${index}`,name:`Product ${index}`,status:index===400?'应用暂不可用':'应用正在运行'}));
 const host=document.createElement('div');document.body.append(host);
 const root=createRoot(host),onOpen=vi.fn(),onShare=vi.fn();
 const render=()=>act(()=>root.render(<ProductList items={items} header={<div>Expanded folder</div>} footer={<div>Pagination</div>} onOpen={onOpen} onShare={onShare}/>));
 try {
  fixture.offset=0;render();
  expect(fixture.props.data).toHaveLength(500);
  expect(fixture.props.windowSize).toBe(5);
  expect(host.querySelectorAll('[data-testid^="product-row-"]')).toHaveLength(10);
  expect(host.querySelector('[data-testid="product-row-app-400"]')).toBeNull();
  fixture.offset=400;render();
  expect(host.querySelector('[data-testid="product-row-app-0"]')).toBeNull();
  const row=host.querySelector<HTMLElement>('[data-testid="product-row-app-400"]')!;
  expect(row.textContent).toContain('应用暂不可用');
  act(()=>row.click());
  act(()=>host.querySelector<HTMLElement>('[data-testid="share-publication-app-400"]')!.click());
  expect(onOpen).toHaveBeenCalledWith('app-400');
  expect(onShare).toHaveBeenCalledWith('app-400');
  expect(host.textContent).toContain('Expanded folder');
  expect(host.textContent).toContain('Pagination');
 } finally {act(()=>root.unmount());host.remove();}
});
