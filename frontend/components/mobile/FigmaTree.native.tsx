import {View} from 'react-native';
import {NativeFigmaScene} from './NativeFigmaScene.native';
import type {FigmaTreeNode} from './FigmaTree';
export type {FigmaTreeNode};
export function FigmaTree({node,testID,width=node.size.x}:{node:FigmaTreeNode;prefix:string;testID?:string;width?:number}){
 const height=node.size.y * width / node.size.x;
 return <View pointerEvents="none" style={{width,height}}><NativeFigmaScene node={node} width={node.size.x} height={height} sourceHeight={node.size.y} testID={testID}/></View>;
}
