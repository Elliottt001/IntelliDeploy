import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from 'vitest';

import { patchIOS27SceneLifecycle,patchSceneDelegate } from '../scripts/ios-scene-lifecycle-patch.mjs';

describe('iOS scene lifecycle', () => {
  test('cold links initialize Expo Linking before the React router reads its initial URL',()=>{
    const patched=patchSceneDelegate('class SceneDelegate: UIResponder, UIWindowSceneDelegate {}\nclass ReactNativeDelegate: ExpoReactNativeFactoryDelegate {}');
    const scene=patched.slice(patched.indexOf('func scene('),patched.indexOf('func scene(_ scene: UIScene, openURLContexts'));
    expect(scene).toContain('forward(context, to: appDelegate)');
    expect(scene).toContain('forward(activity, to: appDelegate)');
    expect(scene.indexOf('forward(context, to: appDelegate)')).toBeLessThan(scene.indexOf('factory.startReactNative'));
    expect(patchSceneDelegate(patched)).toBe(patched);
  });
  test('patches a generated Expo shell idempotently for the iOS 27 scene lifecycle', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'intellideploy-scene-'));
    const infoPlistPath = join(directory, 'Info.plist');
    const appDelegatePath = join(directory, 'AppDelegate.swift');
    writeFileSync(infoPlistPath, '<dict>\n    <key>UILaunchStoryboardName</key>\n</dict>\n');
    writeFileSync(appDelegatePath, `class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    let factory = ExpoReactNativeFactory(delegate: ReactNativeDelegate())
    reactNativeFactory = factory
#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {}
`);

    await patchIOS27SceneLifecycle({ infoPlistPath, appDelegatePath });
    await patchIOS27SceneLifecycle({ infoPlistPath, appDelegatePath });

    const infoPlist = readFileSync(infoPlistPath, 'utf8');
    const appDelegate = readFileSync(appDelegatePath, 'utf8');

    expect(infoPlist).toContain('<key>UIApplicationSceneManifest</key>');
    expect(infoPlist).toContain('<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>');
    expect(appDelegate).toContain('class SceneDelegate: UIResponder, UIWindowSceneDelegate');
    expect(appDelegate).toContain('UIWindow(windowScene: windowScene)');
    expect(appDelegate.match(/class SceneDelegate/g)).toHaveLength(1);
    expect(appDelegate).not.toContain('UIWindow(frame: UIScreen.main.bounds)');
  });
});
