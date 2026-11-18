const exactPublicPaths = new Set([
  '/login',
  '/register',
  '/password-recovery',
  '/settings',
  '/privacy',
  '/store',
  '/store/ranking',
  '/community',
]);

const communityDetailPath = /^\/community\/[A-Za-z0-9_-]+$/;
const safeNextPath = /^\/(?:store(?:\/ranking)?|community(?:\/[A-Za-z0-9_-]+)?|chatbot|app-gallery|billing|notifications|library\/(?:favorites|recent)|app-detail\/[A-Za-z0-9_-]+)$/;

export type SafeNextPath = `/${string}`;

export function isPublicPath(pathname: string): boolean {
  return exactPublicPaths.has(pathname) || communityDetailPath.test(pathname);
}

export function sanitizeNextPath(value: unknown): SafeNextPath | '/' {
  if (value === '/') {
    return '/';
  }

  return typeof value === 'string' && safeNextPath.test(value)
    ? (value as SafeNextPath)
    : '/';
}

export function nativeProtectedLinkPath(value:unknown):SafeNextPath|'/'|null{
 if(typeof value!=='string')return null;
 try{
  const url=new URL(value);
  if(url.protocol!=='intellideploy:'||url.username||url.password)return null;
  const path=('/'+url.hostname+url.pathname).replace(/\/{2,}/g,'/');
  return !isPublicPath(path)&&sanitizeNextPath(path)===path?path as SafeNextPath:null;
 }catch{return null;}
}
