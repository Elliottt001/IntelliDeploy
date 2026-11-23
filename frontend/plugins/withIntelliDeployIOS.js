const {withInfoPlist,withAppDelegate,withPodfileProperties,withPodfile,withXcodeProject,withProjectBuildGradle}=require('@expo/config-plugins');
const {patchSceneDelegate}=require('../scripts/ios-scene-lifecycle-patch.mjs');
module.exports=function withIntelliDeployIOS(config){
 config=withProjectBuildGradle(config,value=>{
  const marker='// IntelliDeploy RN screenshot clipping compatibility';
  if(!value.modResults.contents.includes(marker))value.modResults.contents+=`\n${marker}
project(':shopify_react-native-skia') {
  afterEvaluate {
    def originalScreenshot = new File(rootProject.projectDir, '../../node_modules/@shopify/react-native-skia/android/src/main/java/com/shopify/reactnative/skia/ViewScreenshotService.java').canonicalPath
    android.sourceSets.main.java.srcDir(new File(rootProject.projectDir, '../native/android'))
    android.sourceSets.main.java.exclude { element -> element.file.canonicalPath == originalScreenshot }
  }
}
// End IntelliDeploy RN screenshot clipping compatibility
`;
  return value;
 });
 config=withXcodeProject(config,value=>{
  const configurations=value.modResults.pbxXCBuildConfigurationSection();
  for(const item of Object.values(configurations)){
   if(!item?.buildSettings)continue;
   const current=Number.parseFloat(String(item.buildSettings.IPHONEOS_DEPLOYMENT_TARGET??'0').replace(/["']/g,''));
   if(!Number.isFinite(current)||current<16)item.buildSettings.IPHONEOS_DEPLOYMENT_TARGET='16.0';
  }
  return value;
 });
 config=withPodfileProperties(config,value=>{
  value.modResults['ios.buildReactNativeFromSource']='true';
  value.modResults['ios.deploymentTarget']='16.0';return value;
 });
 config=withInfoPlist(config,value=>{
  value.modResults.UIApplicationSceneManifest={UIApplicationSupportsMultipleScenes:false,
   UISceneConfigurations:{UIWindowSceneSessionRoleApplication:[{UISceneConfigurationName:'Default Configuration',UISceneDelegateClassName:'$(PRODUCT_MODULE_NAME).SceneDelegate'}]}};
  return value;
 });
 config=withPodfile(config,value=>{
  const minimumMarker='# IntelliDeploy release iOS minimum';
  if(!value.modResults.contents.includes(minimumMarker))value.modResults.contents=value.modResults.contents.replace('    react_native_post_install(',`    ${minimumMarker}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |configuration|
        current = configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current) < Gem::Version.new('16.0')
          configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0'
        end
      end
    end
    # End IntelliDeploy release iOS minimum
    react_native_post_install(`);
  const marker='# IntelliDeploy Fabric screenshot lookup';
  if(!value.modResults.contents.includes(marker))value.modResults.contents=value.modResults.contents.replace('post_install do |installer|', `post_install do |installer|
    ${marker}
    target = installer.pods_project.targets.find { |item| item.name == 'react-native-skia' }
    if target
      source = target.source_build_phase.files.find { |item| item.file_ref.path.end_with?('ViewScreenshotService.mm') }
      raise 'Skia screenshot source not found' unless source
      source.file_ref.path = File.expand_path('../native/IOSViewScreenshotService.mm', __dir__)
      source.file_ref.source_tree = '<absolute>'
      target.build_configurations.each do |configuration|
        paths = configuration.build_settings['HEADER_SEARCH_PATHS'] || ['$(inherited)']
        paths = [paths] unless paths.is_a?(Array)
        configuration.build_settings['HEADER_SEARCH_PATHS'] = paths + ['$(PODS_TARGET_SRCROOT)/apple']
      end
    end
    # End IntelliDeploy Fabric screenshot lookup`);
  return value;
 });
 return withAppDelegate(config,value=>{value.modResults.contents=patchSceneDelegate(value.modResults.contents);return value;});
};
