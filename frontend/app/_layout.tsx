import { SourceRouteTransition } from '../components/mobile/SourceRouteTransition';
import { BackdropCaptureProvider, renderBackdropScreen } from '../components/mobile/glass/BackdropCaptureProvider';
import '../global.css';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { ActivityIndicator, LogBox, Platform, View } from 'react-native';
import { isPublicPath } from '../features/navigation/routePolicy';
import { authAPI } from '../services/api';
import { mobileFontAssets } from '../theme/fonts';

if (Platform.OS !== 'web') {
  LogBox.ignoreLogs(['Some of the used filters are not yet supported on native platforms']);
}

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function bootstrapAuth() {
      try {
        const token = await authAPI.getToken();
        if (isMounted) {
          setIsAuthenticated(Boolean(token));
        }
      } catch {
        console.warn('Auth bootstrap failed');
        if (isMounted) {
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
        setIsAuthenticated(Boolean(token));
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isCheckingAuth) {
      return;
    }

    const isPublicRoute = isPublicPath(pathname);

    if (isPublicRoute) {
      return;
    }

    if (!isAuthenticated) {
      router.replace({ pathname: '/login', params: { next: pathname } });
    }
  }, [isAuthenticated, isCheckingAuth, pathname, router]);

  const isPublicRoute = isPublicPath(pathname);
  const shouldShowAuthOverlay = isCheckingAuth && !isPublicRoute;


  const [fontsLoaded] = useFonts(mobileFontAssets);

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
      <SourceRouteTransition currentPath={pathname}><Stack
        screenLayout={renderBackdropScreen}
        screenOptions={{
          animation: 'none', // The source presentation owns slide/SMART timing on native too.
          headerStyle: { backgroundColor: '#4A90D9' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '600' },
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
