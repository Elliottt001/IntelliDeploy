import { readFile, writeFile } from 'node:fs/promises';

const legacyWindowStartup = `#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif
`;

const sceneManifest = `    <key>UIApplicationSceneManifest</key>
    <dict>
      <key>UIApplicationSupportsMultipleScenes</key>
      <false/>
      <key>UISceneConfigurations</key>
      <dict>
        <key>UIWindowSceneSessionRoleApplication</key>
        <array>
          <dict>
            <key>UISceneConfigurationName</key>
            <string>Default Configuration</string>
            <key>UISceneDelegateClassName</key>
            <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
          </dict>
        </array>
      </dict>
    </dict>
`;

const sceneDelegate = `class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard
      let windowScene = scene as? UIWindowScene,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate,
      let factory = appDelegate.reactNativeFactory
    else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: nil)

    if let context = connectionOptions.urlContexts.first {
      forward(context, to: appDelegate)
    }
    if let userActivity = connectionOptions.userActivities.first {
      forward(userActivity, to: appDelegate)
    }
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in URLContexts {
      forward(context, to: appDelegate)
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    forward(userActivity, to: appDelegate)
  }

  private func forward(_ context: UIOpenURLContext, to appDelegate: AppDelegate) {
    var options: [UIApplication.OpenURLOptionsKey: Any] = [:]
    if let sourceApplication = context.options.sourceApplication {
      options[.sourceApplication] = sourceApplication
    }
    if let annotation = context.options.annotation {
      options[.annotation] = annotation
    }
    _ = appDelegate.application(UIApplication.shared, open: context.url, options: options)
  }

  private func forward(_ userActivity: NSUserActivity, to appDelegate: AppDelegate) {
    _ = appDelegate.application(
      UIApplication.shared,
      continue: userActivity,
      restorationHandler: { _ in })
  }
}

`;

export async function patchIOS27SceneLifecycle({ infoPlistPath, appDelegatePath }) {
  let infoPlist = await readFile(infoPlistPath, 'utf8');
  if (!infoPlist.includes('<key>UIApplicationSceneManifest</key>')) {
    const anchor = '    <key>UILaunchStoryboardName</key>';
    if (!infoPlist.includes(anchor)) throw new Error('Info.plist launch anchor is missing');
    infoPlist = infoPlist.replace(anchor, `${sceneManifest}${anchor}`);
    await writeFile(infoPlistPath, infoPlist);
  }

  let appDelegate = await readFile(appDelegatePath, 'utf8');
  if (!appDelegate.includes('class SceneDelegate: UIResponder, UIWindowSceneDelegate')) {
    if (!appDelegate.includes(legacyWindowStartup)) {
      throw new Error('AppDelegate legacy window startup block is missing');
    }
    const anchor = 'class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {';
    if (!appDelegate.includes(anchor)) throw new Error('ReactNativeDelegate anchor is missing');
    appDelegate = appDelegate
      .replace(legacyWindowStartup, '')
      .replace(anchor, `${sceneDelegate}${anchor}`);
    await writeFile(appDelegatePath, appDelegate);
  }
}
