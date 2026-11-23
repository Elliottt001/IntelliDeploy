import {geometryManifest} from '../../../design/runtime/geometryManifest';
import type {FigmaTreeNode} from '../FigmaTree';
import type {FigmaVectorLayer} from '../../../design/figmaComponentEvidence';
import type {GlassSourceNode,RawShellPaint} from './sourceGlassModel';
const identity={m00:1,m01:0,m02:0,m10:0,m11:1,m12:0};
const hex=(c:NonNullable<RawShellPaint['color']>)=>`#${[c.r,c.g,c.b].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')}`;
function buildShellNode(source:GlassSourceNode,id:string):FigmaTreeNode{
 const geometry:FigmaVectorLayer[]=[];
 for(const [paths,paints] of [[source.paths,source.fillPaints],[source.strokePaths,source.strokePaints]] as const){
  for(const paint of paints??[]){if(paint.visible===false)continue;
   const m=paint.transform;
   for(const path of paths??[])geometry.push({...path,sourceNodeId:id as `${number}:${number}`,opacity:(paint.opacity??1)*(paint.color?.a??1),fill:paint.color?hex(paint.color):undefined,paint:{type:paint.type as NonNullable<FigmaVectorLayer['paint']>['type'],opacity:paint.opacity??1,variableIds:[],transform:m?`matrix(${m.m00} ${m.m10} ${m.m01} ${m.m11} ${m.m02} ${m.m12})`:undefined,gradientStops:paint.stops?.map(stop=>({color:hex(stop.color),opacity:stop.color.a,position:stop.position,variableIds:[]}))}});
  }
 }
 const base={size:source.size,transform:identity,opacity:1,visible:true,clipsContent:false,mask:false,booleanOperation:false,maskPaths:[],geometry:[],effects:[],children:[]};
 return {...base,sourceNodeId:'source-shared-shell',children:[{...base,sourceNodeId:id,geometry,effects:source.effects}]};
}

function transformShell(node:FigmaTreeNode,transform?:string):FigmaTreeNode{
 const values=transform?.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number);
 if(!values)return node;
 const [m00,m10,m01,m11,m02,m12]=values;
 return {...node,children:[{...node.children[0],transform:{m00,m10,m01,m11,m02,m12}}]};
}

const suggestion=geometryManifest.workspaceSuggestion;
const suggestionNode=buildShellNode(suggestion.tokens,suggestion.geometryAssetId);
let lastPlacement:{transform:string;node:FigmaTreeNode}|undefined;

export function sourceShellNode(source:GlassSourceNode,id:string,transform?:string):FigmaTreeNode{
 // Only the compiled ordinary suggestion is selected by its authored ID.
 // Other shells (including the focus representative) keep the old data path.
 if(id!==suggestion.geometryAssetId)return transformShell(buildShellNode(source,id),transform);
 if(!transform)return suggestionNode;
 if(lastPlacement?.transform===transform)return lastPlacement.node;
 const node=transformShell(suggestionNode,transform);
 lastPlacement={transform,node};
 return node;
}
