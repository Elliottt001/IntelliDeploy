const {withInfoPlist,withAppDelegate,withPodfileProperties,withPodfile}=require('@expo/config-plugins');
const {patchSceneDelegate}=require('../scripts/ios-scene-lifecycle-patch.mjs');
module.exports=function withIntelliDeployIOS(config){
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
