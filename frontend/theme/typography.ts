import { Platform } from 'react-native';

export const mobileFontFamilies = {
  display: 'ZiTiQuanWeiJunHei',
  body: 'AlibabaPuHuiTiRegular',
  bodyL3: 'AlibabaPuHuiTiRegularL3',
  medium: 'AlibabaPuHuiTiMedium',
  emphasis: 'AlibabaPuHuiTiSemiBold',
  pingFang: Platform.OS === 'ios' || Platform.OS === 'web' ? 'PingFang SC' : 'AlibabaPuHuiTiRegular',
  inter: Platform.OS === 'web' ? 'Inter, sans-serif' : 'AlibabaPuHuiTiRegular',
} as const;

export const mobileTypography = {
  display: {
    fontFamily: mobileFontFamilies.display,
    fontSize: 32,
    lineHeight: 40,
  },
  title: {
    fontFamily: mobileFontFamilies.emphasis,
    fontSize: 22,
    lineHeight: 30,
  },
  body: {
    fontFamily: mobileFontFamilies.body,
    fontSize: 16,
    lineHeight: 24,
  },
  caption: {
    fontFamily: mobileFontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
  },
} as const;

// Medium is used by the authored Mibo thinking state in both workspace routes.
export function fontUseForScreen(screen: string): 'workspace' | undefined {
  return screen === 'chatbot' || screen === 'app-detail/[id]' ? 'workspace' : undefined;
}
