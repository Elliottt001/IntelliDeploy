const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('node:path');

const config = getDefaultConfig(__dirname, {
  isCSSEnabled: true,
});

// Separate acceptance builds may clear their caches while another Metro runs.
if (process.env.INTELLIDEPLOY_METRO_CACHE_ROOT) {
  const root = path.resolve(process.env.INTELLIDEPLOY_METRO_CACHE_ROOT);
  const { FileStore } = require('metro-cache');
  config.cacheStores = [new FileStore({ root: path.join(root, 'transforms') })];
  config.fileMapCacheDirectory = path.join(root, 'file-map');
}

const { assetExts, sourceExts } = config.resolver;

config.transformer = {
  ...config.transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer/expo'),
};

config.resolver = {
  ...config.resolver,
  // Next build output changes independently of Expo's source graph.
  blockList: [
    ...(Array.isArray(config.resolver.blockList) ? config.resolver.blockList : config.resolver.blockList ? [config.resolver.blockList] : []),
    /[/\\]\.next[/\\]/,
  ],
  assetExts: assetExts.filter((ext) => ext !== 'svg'),
  sourceExts: [...sourceExts, 'svg'],
};

module.exports = withNativeWind(config, {
  input: './global.css',
});
