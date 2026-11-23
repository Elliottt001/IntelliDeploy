export const homeCardKeys=['store','products','community','profile'] as const;
export type HomeCardKey=typeof homeCardKeys[number];
export type HomeCapturePlan={
 order:readonly HomeCardKey[];
 cards:readonly {key:HomeCardKey;slot:number;zIndex:1|10;inputIds:readonly string[];controlId:string;captureId:string}[];
 updates:readonly {id:string;dependencies:readonly string[]}[];
};
export function homeCardCapturePlan(expanded:HomeCardKey|null,baseIds:readonly string[]):HomeCapturePlan{
 if(expanded!==null&&!homeCardKeys.includes(expanded))throw Error('Unknown expanded home card');
 if(baseIds.some(id=>id.startsWith('home-card-prefix:')||id.startsWith('home-control:')||id==='home-footer-prefix'))throw Error('Invalid home capture base: owned or later input');
 const base=[...new Set(baseIds)],order=homeCardKeys.filter(k=>k!==expanded).concat(expanded?[expanded]:[]);
 const cards=homeCardKeys.map((key,slot)=>({key,slot,zIndex:(key===expanded?10:1) as 1|10,
  inputIds:[...base,...order.slice(0,order.indexOf(key)).map(k=>'home-card-prefix:'+k)],controlId:'home-control:'+key,captureId:'home-card-prefix:'+key}));
 return {order,cards,updates:cards.flatMap(card=>[
  {id:card.controlId,dependencies:card.inputIds},
  {id:card.captureId,dependencies:[...card.inputIds,card.controlId]},
 ])};
}
