import {View,StyleSheet} from 'react-native';
import {glassEvidence} from '../../../design/glassEvidence';
import {NativeFigmaScene} from '../NativeFigmaScene.native';
import {sourceShellNode} from './sourceShellNode';
import {ordinaryShellMaterialRecipes} from '../../../design/runtime/materialRecipes';

type SourceGlassSurfaceProps={
 sourceNodeId?:string;
 canvasSize?:{width:number;height:number};
 transform?:string;
};

const migratedRecipes=Object.freeze(Object.values(ordinaryShellMaterialRecipes));
const usesNativeShell=(sourceNodeId?:string)=>
 !!sourceNodeId&&migratedRecipes.some((materialRecipe)=>materialRecipe.sourceNodeIds.includes(sourceNodeId));

export function SourceGlassSurface({sourceNodeId,canvasSize,transform}:SourceGlassSurfaceProps){
 const source=sourceNodeId?glassEvidence[sourceNodeId]:undefined;if(!source||!sourceNodeId)return null;
 if(usesNativeShell(sourceNodeId))return null;
 // Optics sample the real prefix, then the authored paints cover them once.
 // Return only this shape's source graphic, never its entire prefix rectangle.
 return <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}><NativeFigmaScene surfaceOnly width={canvasSize?.width??source.size.x} height={canvasSize?.height??source.size.y} node={sourceShellNode(source,sourceNodeId,transform)}/></View>;
}

export const sourceSurfacePaintStyle=(sourceNodeId?:string)=>
 usesNativeShell(sourceNodeId)
  ?undefined
  :sourceNodeId&&glassEvidence[sourceNodeId]?{backgroundColor:'transparent',borderWidth:0,shadowOpacity:0}:undefined;
