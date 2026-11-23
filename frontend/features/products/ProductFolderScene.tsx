import type {PropsWithChildren} from 'react';
export type ProductFolderSceneProps=PropsWithChildren<{expanded:boolean;width:number;items:readonly {id:string;name:string}[]}>;
export function ProductFolderScene({children}:ProductFolderSceneProps){return <>{children}</>;}
