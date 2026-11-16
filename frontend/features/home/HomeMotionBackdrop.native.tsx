import type {PropsWithChildren,ReactNode} from 'react';
import {LiveGlassBackdrop} from '../../components/mobile/glass/LiveGlassBackdrop.native';
/** The later footer sees the actual earlier scroll presentation, rendered once. */
const nestedHomeDependencies=['home-content-prefix','home-card-prefix:store','home-card-prefix:products','home-card-prefix:community','home-card-prefix:profile','home-control:store','home-control:products','home-control:community','home-control:profile'] as const;
export function HomeFooterBackdrop({scrollContent,children,dependencies=nestedHomeDependencies}:PropsWithChildren<{scrollContent:ReactNode;dependencies?:readonly string[]}>){return <LiveGlassBackdrop captureId="home-footer-prefix" additionalDependencies={dependencies} mode="flow" captureStyle={{flex:1}} underlay={scrollContent}>{children}</LiveGlassBackdrop>;}
/** Same-card control input is its earlier artwork/copy, never the control. */
export function HomeControlBackdrop({cardKey,artwork,children}:PropsWithChildren<{cardKey:string;artwork:ReactNode}>){return <LiveGlassBackdrop captureId={`home-control:${cardKey}`} interactiveUnderlay underlay={artwork}>{children}</LiveGlassBackdrop>;}
