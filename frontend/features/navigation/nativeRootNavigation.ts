import type {Href,Router} from 'expo-router';
/** Native home is the root of the stack. Repeated returns must release old pages. */
export function navigateMobileRoute(router:Pick<Router,'push'|'dismissTo'>,href:string,platform:string){
 if(href==='/'&&platform!=='web')router.dismissTo('/');
 else router.push(href as Href);
}
