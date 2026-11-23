import type {PropsWithChildren,ReactNode} from 'react';
import {LiveGlassBackdrop} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import {useOptionalHomeCardCaptureScope} from './HomeCardCaptureScope.native';
import type {HomeCardKey} from './homeCardCaptureGraph';
/** The later footer sees the actual earlier scroll presentation, rendered once. */
const nestedHomeDependencies=['home-content-prefix','home-card-prefix:store','home-card-prefix:products','home-card-prefix:community','home-card-prefix:profile','home-control:store','home-control:products','home-control:community','home-control:profile'] as const;
export function HomeFooterBackdrop({scrollContent,children,dependencies=nestedHomeDependencies}:PropsWithChildren<{scrollContent:ReactNode;dependencies?:readonly string[]}>){
 if(dependencies.includes('home-footer-prefix'))throw Error('Invalid home footer dependency: self feedback');
 // Keep the default legacy chain and explicit scoped-input contract until native approval.
 const retained=[...new Set(dependencies)];
 return <LiveGlassBackdrop captureId="home-footer-prefix" additionalDependencies={retained} mode="flow" captureStyle={{flex:1}} underlay={scrollContent}>{children}</LiveGlassBackdrop>;
}
/** Same-card control input is its earlier artwork/copy, never the control. */
export function HomeControlBackdrop({cardKey,artwork,children}:PropsWithChildren<{cardKey:string;artwork:ReactNode}>){const scope=useOptionalHomeCardCaptureScope(),id=`home-control:${cardKey}`;return <LiveGlassBackdrop captureId={id} {...(scope?{input:scope.input(cardKey as HomeCardKey),topologyVersion:scope.topologyVersion,dependenciesManagedExternally:true,onCaptured:(layer:Parameters<typeof scope.publish>[1],key:Parameters<typeof scope.publish>[2])=>scope.publish(id,layer,key),onRegistrationChange:(active:boolean)=>scope.registered(id,active)}:{})} interactiveUnderlay underlay={artwork}>{children}</LiveGlassBackdrop>;}
