import { SourceRouteTransition,type LiveRouteOwner } from '../components/mobile/SourceRouteTransition';
import { BackdropCaptureProvider, renderBackdropScreen } from '../components/mobile/glass/BackdropCaptureProvider';
import '../global.css';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { useEffect, useRef, useState } from 'react';
import {useLinkingURL} from 'expo-linking';
import { ActivityIndicator, LogBox, Platform, View } from 'react-native';
import { isPublicPath,nativeProtectedLinkPath } from '../features/navigation/routePolicy';
import {nativeTransitionPolicy} from '../features/navigation/nativeTransitionPolicy';
import { authAPI } from '../services/api';
import { mobileFontAssets } from '../theme/fonts';

if (Platform.OS !== 'web') {
  LogBox.ignoreLogs(['Some of the used filters are not yet supported on native platforms']);
}

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const lastPath = useRef(pathname), transitionOrigin = useRef(pathname);
  const liveRouteOwner=useRef<LiveRouteOwner|null>(null);
  if(lastPath.current!==pathname){transitionOrigin.current=lastPath.current;lastPath.current=pathname;}
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionGeneration,setSessionGeneration] = useState(0);
  const previousToken = useRef<string|null>(null);
  const nativeURL=useLinkingURL();
  const [fontsLoaded] = useFonts(mobileFontAssets);
  const pendingNativeLink=useRef(Platform.OS==='web'?null:nativeProtectedLinkPath(nativeURL));
  const lastAuthRedirect=useRef<string|null>(null);
  useEffect(()=>{
    if(Platform.OS==='web')return;
    pendingNativeLink.current=nativeProtectedLinkPath(nativeURL);lastAuthRedirect.current=null;
  },[nativeURL]);

  useEffect(() => {
    let isMounted = true;
    let receivedSessionEvent = false;

    async function bootstrapAuth() {
      try {
        const token = await authAPI.getToken();
        if (isMounted && !receivedSessionEvent) {
          previousToken.current = token;
          setIsAuthenticated(Boolean(token));
        }
      } catch {
        console.warn('Auth bootstrap failed');
        if (isMounted && !receivedSessionEvent) {
          setIsAuthenticated(false);
        }
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    bootstrapAuth();

    const unsubscribe = authAPI.subscribe((token) => {
      if (isMounted) {
        receivedSessionEvent = true;
        if(previousToken.current!==token){previousToken.current=token;if(token!==null)setSessionGeneration(value=>value+1);}
        setIsAuthenticated(Boolean(token));
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isCheckingAuth || !fontsLoaded) {
      return;
    }
    if(isAuthenticated){
      const pending=pendingNativeLink.current;
      pendingNativeLink.current=null;lastAuthRedirect.current=null;
      if(pending&&pathname!==pending)router.replace(pending);
      return;
    }
    // Stack.Protected may already have fallen back to login before pathname updates.
    const pending=pendingNativeLink.current;
    if(pending){
      if(lastAuthRedirect.current!==pending){lastAuthRedirect.current=pending;router.replace({pathname:'/login',params:{next:pending}});}
      return;
    }

    const isPublicRoute = isPublicPath(pathname);

    if (isPublicRoute) {
      return;
    }

    if (!isAuthenticated) {
      router.replace({ pathname: '/login', params: { next: pathname } });
    }
  }, [isAuthenticated, isCheckingAuth, pathname, router,nativeURL,fontsLoaded]);

  const isPublicRoute = isPublicPath(pathname);
  const shouldShowAuthOverlay = isCheckingAuth && !isPublicRoute;


  if (!fontsLoaded || isCheckingAuth) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#EFF3FF',
        }}
      >
        <ActivityIndicator color="#7C62FF" size="large" />
      </View>
    );
  }

  return (
    <BackdropCaptureProvider><View style={{ flex: 1 }}>
      <SourceRouteTransition key={sessionGeneration} currentPath={pathname} onOwnershipChange={(owner,scope)=>{if(owner||liveRouteOwner.current?.owner===scope)liveRouteOwner.current=owner;}}><Stack
        screenLayout={renderBackdropScreen}
        screenOptions={({route})=>{
          const target=route.name==='index'?'/':route.name==='community/index'?'/community':'/'+route.name;
          const policy=nativeTransitionPolicy(transitionOrigin.current,target);
          const owner=liveRouteOwner.current;
          const livePair=!!owner&&((owner.from===transitionOrigin.current&&owner.to===target)||(owner.to===transitionOrigin.current&&owner.from===target));
          return {
            // Without an installed live owner, cold/direct routes retain platform fallback.
            animation: Platform.OS==='web'||(policy.needsLiveAdapter&&livePair)?'none':policy.animation,
            gestureEnabled: true,
            headerStyle: { backgroundColor: '#4A90D9' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '600' },
          };
        }}
      >
        <Stack.Protected guard={Platform.OS === 'web' || isAuthenticated}>
          <Stack.Screen name="index" options={{title:'IntelliDeploy',headerShown:false}}/>
          <Stack.Screen name="app-gallery" options={{headerShown:false}}/>
          <Stack.Screen name="chatbot" options={{headerShown:false}}/>
          <Stack.Screen name="app-detail/[id]" options={{headerShown:false}}/>
          <Stack.Screen name="billing" options={{headerShown:false}}/>
          <Stack.Screen name="notifications" options={{headerShown:false}}/>
          <Stack.Screen name="library/[kind]" options={{headerShown:false}}/>
        </Stack.Protected>
        <Stack.Screen name="login" options={{headerShown:false}}/>
        <Stack.Screen name="register" options={{headerShown:false}}/>
        <Stack.Screen name="password-recovery" options={{headerShown:false}}/>
        <Stack.Screen name="privacy" options={{headerShown:false}}/>
        <Stack.Screen name="settings" options={{headerShown:false}}/>
        <Stack.Screen name="store" options={{headerShown:false}}/>
        <Stack.Screen name="store/ranking" options={{headerShown:false}}/>
        <Stack.Screen name="community/index" options={{headerShown:false}}/>
        <Stack.Screen name="community/[id]" options={{headerShown:false}}/>
      </Stack></SourceRouteTransition>

      {shouldShowAuthOverlay && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#EFF3FF',
          }}
        >
          <ActivityIndicator color="#7C62FF" size="large" />
        </View>
      )}
    </View></BackdropCaptureProvider>
  );
}
