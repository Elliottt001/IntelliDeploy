import {expect,test,vi} from 'vitest';
import {navigateMobileRoute} from '../features/navigation/nativeRootNavigation';
test('returning home unwinds retained native screens without changing browser history',()=>{
 const router={push:vi.fn(),dismissTo:vi.fn()};
 navigateMobileRoute(router,'/','android');expect(router.dismissTo).toHaveBeenCalledWith('/');expect(router.push).not.toHaveBeenCalled();
 navigateMobileRoute(router,'/store','android');expect(router.push).toHaveBeenLastCalledWith('/store');
 navigateMobileRoute(router,'/','web');expect(router.push).toHaveBeenLastCalledWith('/');
});
