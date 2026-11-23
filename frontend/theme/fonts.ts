export const criticalFontAssets = {
  ZiTiQuanWeiJunHei: require('../assets/fonts/ZiTiQuanWeiJunHei-W3.ttf'),
  AlibabaPuHuiTiLight: require('../assets/fonts/AlibabaPuHuiTi-3-45-Light.ttf'),
  AlibabaPuHuiTiRegular: require('../assets/fonts/AlibabaPuHuiTi-3-55-Regular.ttf'),
  AlibabaPuHuiTiRegularL3: require('../assets/fonts/AlibabaPuHuiTi-3-55-RegularL3.ttf'),
  AlibabaPuHuiTiSemiBold: require('../assets/fonts/AlibabaPuHuiTi-3-75-SemiBold.ttf'),
  AlibabaPuHuiTiBold: require('../assets/fonts/AlibabaPuHuiTi-3-85-Bold.ttf'),
} as const;

// Kept as the root asset-map export for existing consumers.
export const mobileFontAssets = criticalFontAssets;

export const pageFontAssets = {
  workspace: {
    AlibabaPuHuiTiMedium: require('../assets/fonts/Alibaba_PuHuiTi_2.0_65_Medium_65_Medium.ttf'),
  },
} as const;
