import {Platform} from 'react-native';
import {navigateMobileRoute} from '../../features/navigation/nativeRootNavigation';
import {usePublicShare} from '../navigation/usePublicShare';
import { getSourceMotion } from '../../design/sourceMotionEvidence';
import type { components } from '@intellideploy/api-client';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppBackground,
  BottomNav,
  CircleAction,
  EmptyState,
  ErrorState,
} from '../../components/mobile';
import {formalMobileControls} from '../../design/formalMobileControls';
import {rankingRenderEvidence as rowSource} from '../../design/rankingRenderEvidence';
import {getMobileLayout} from '../../theme/responsive';
import { phase1Api } from '../../services/api';
import { mobileColors, mobileRadii, mobileSpacing } from '../../theme/tokens';
import { mobileFontFamilies, mobileTypography } from '../../theme/typography';
import {
  mergePublicationPages,
  sortByRecentUpdate,
  type Publication,
} from './publicationViewModel';

type PublicationPage = components['schemas']['PublicationPage'];

const rgba = (hex: string, alpha: number) => {
  const value = hex.slice(1);
  const channels = [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
  return `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${alpha})`;
};
const rankingTitleShadow = rowSource.introTitle.effects.find(
  (effect) => effect.rawType === 'DROP_SHADOW',
)!;

export default function StoreRankingScreen() {
  const router = useRouter();
  const publicShare=usePublicShare();
  const insets = useSafeAreaInsets();
  const viewport=useWindowDimensions(),layout=getMobileLayout(viewport.width,insets),headerSource=formalMobileControls.productHeader,source=rowSource.layout;
  const headerLeft=source.header.x-3+Math.max(0,(viewport.width-375)/2),headerWidth=Math.min(source.header.width+6,viewport.width-insets.left-insets.right-35);
  const listWidth=Math.min(source.listSurface.width,layout.contentWidth-13);
  const [items, setItems] = useState<Publication[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const epoch = useRef(0);
  const activePage = useRef<{cursor: string; epoch: number} | null>(null);

  const load = async () => {
    const requestEpoch = ++epoch.current;
    activePage.current = null;
    setLoading(true);
    setError('');
    try {
      const page = await phase1Api.listPublications();
      if (requestEpoch !== epoch.current) return;
      setItems(page.items);
      setNextCursor(page.next_cursor ?? null);
    } catch {
      if (requestEpoch !== epoch.current) return;
      setError('公开应用更新暂时无法加载');
    } finally {
      if (requestEpoch === epoch.current) setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const ranked = useMemo(() => sortByRecentUpdate(items), [items]);

  const loadMore = async () => {
    const cursor = nextCursor;
    const requestEpoch = epoch.current;
    if (!cursor || (activePage.current?.cursor === cursor && activePage.current.epoch === requestEpoch)) return;
    activePage.current = {cursor, epoch: requestEpoch};
    setLoadingMore(true);
    setError('');
    try {
      const page: PublicationPage = await phase1Api.listPublications(cursor);
      if (requestEpoch !== epoch.current) return;
      setItems((current) => mergePublicationPages(current, page.items));
      setNextCursor(page.next_cursor ?? null);
    } catch {
      if (requestEpoch !== epoch.current) return;
      setError('更多应用加载失败');
    } finally {
      if (activePage.current?.cursor === cursor && activePage.current.epoch === requestEpoch) {
        activePage.current = null;
      }
      if (requestEpoch === epoch.current) setLoadingMore(false);
    }
  };

  const listHeader = <>
    {!!publicShare.feedback&&<Text selectable style={styles.inlineError}>{publicShare.feedback}</Text>}
    <View style={{marginLeft:Math.max(0,source.header.x-layout.gutter)}}><Text style={styles.introTitle}>{rowSource.introTitle.characters}</Text><Text style={{fontFamily:mobileFontFamilies.pingFang,fontSize:rowSource.introSubtitle.fontSize,lineHeight:rowSource.introSubtitle.size.y,color:rowSource.introSubtitle.textColor}}>{rowSource.introSubtitle.characters}</Text></View>
    <View style={[styles.hero,{marginTop:26,width:Math.min(source.hero.width,layout.contentWidth)}]}>
      <Text style={styles.heroTitle}>公开应用近期更新</Text>
      <Text style={styles.heroCopy}>排序依据仅为公开记录的最近更新时间。</Text>
    </View>
    <View style={{height:44,marginTop:4,justifyContent:'center',marginLeft:Math.max(0,source.header.x-layout.gutter)}}><Text style={{fontFamily:mobileFontFamilies.pingFang,fontSize:12,lineHeight:18,color:mobileColors.muted}}>近期更新 · 按最近更新时间排序</Text></View>
  </>;

  const listFooter = <>
    {error && items.length > 0 ? <Text style={styles.inlineError}>{error}</Text> : null}
    {nextCursor ? (
      <View style={styles.moreBlock}>
        <Text style={styles.boundary}>榜单仅排序当前已加载的应用</Text>
        <Pressable
          accessibilityRole="button"
          disabled={loadingMore}
          onPress={() => void loadMore()}
          style={[styles.loadMore, loadingMore && styles.disabled]}
          testID="store-ranking-load-more"
        >
          <Text style={styles.loadMoreLabel}>{loadingMore ? '加载中…' : '加载更多'}</Text>
        </Pressable>
      </View>
    ) : null}
  </>;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AppBackground
        contentStyle={[
          styles.content,
          {
            paddingBottom: Math.max(insets.bottom, 12),
            paddingTop: Math.max(insets.top, 44),
          },
        ]}
        insets={insets}
        testID="mobile-store-ranking"
      >
        <View style={[styles.header,{width:headerWidth,maxWidth:headerWidth,marginLeft:headerLeft-layout.gutter-insets.left}]}>
          <CircleAction
            accessibilityLabel="返回应用商店"
            icon="back"
            surfaceOffset={headerSource.back.surfaceOffset} iconOffset={headerSource.back.iconOffset}
            sourceMotion={getSourceMotion("825:6984","ON_CLICK")} canonicalTarget="/store"
            onPress={() => router.replace('/store')}
          />
          <View style={styles.headerCopy}>
            <Text accessibilityRole="header" style={styles.headerTitle}>
              {rowSource.header.characters}
            </Text>
          </View>
          <CircleAction
            accessibilityLabel="分享公开应用更新列表"
            icon="share"
            surfaceOffset={headerSource.share.surfaceOffset} iconOffset={headerSource.share.iconOffset}
            onPress={() => void publicShare.share({kind:'ranking',title:'公开应用近期更新'})}
          />
        </View>
        <FlatList
          contentContainerStyle={styles.listContent}
          data={loading || (error && items.length === 0) ? [] : ranked}
          initialNumToRender={12}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={mobileColors.primary} size="large" />
              <Text style={styles.loadingText}>正在读取公开应用更新…</Text>
            </View>
          ) : error ? <ErrorState message={error} onRetry={() => void load()} /> : <EmptyState title="暂时没有公开应用" />}
          ListFooterComponent={listFooter}
          ListHeaderComponent={listHeader}
          maintainVisibleContentPosition={{minIndexForVisible: 0}}
          maxToRenderPerBatch={12}
          onEndReached={() => loadMore()}
          onEndReachedThreshold={0.4}
          renderItem={({item, index}) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({pathname: '/community/[id]', params: {id: item.id}})}
              style={[styles.row, {width: listWidth}]}
              testID={`store-ranking-row-${item.id}`}
            >
              <Text style={styles.position}>{index + 1}</Text>
              <View pointerEvents="none" accessibilityLabel={`${item.name}暂无应用预览`} style={styles.previewInitial}><Text style={styles.previewInitialText}>{Array.from(item.name.trim())[0]??'·'}</Text></View>
              <View style={styles.rowCopy}>
                <Text style={styles.name} testID={`store-ranking-name-${item.id}`}>{item.name}</Text>
                <Text style={styles.creator}>{item.summary}</Text>
              </View>
              <Text style={styles.availability} testID={`store-ranking-availability-${item.id}`}>{item.available ? '可使用' : '暂不可用'}</Text>
            </Pressable>
          )}
          style={styles.list}
          testID="store-ranking-list-surface"
          windowSize={7}
        />
        <BottomNav
          active="store"
          onNavigate={(href) => navigateMobileRoute(router,href,Platform.OS)}
          testID="store-ranking-bottom-nav"
        />
      </AppBackground>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 0,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: mobileSpacing.controlMin,
  },
  headerCopy: {
    alignItems: 'center',
  },
  headerTitle: {
    color: rowSource.header.textColor,
    fontFamily: mobileFontFamilies.pingFang,
    fontWeight:'500',
    fontSize: rowSource.header.fontSize,
    lineHeight: rowSource.header.size.y,
  },
  headerSubtitle: {
    color: mobileColors.muted,
    fontFamily: mobileFontFamilies.body,
    fontSize: 10,
    lineHeight: 14,
  },
  introTitle: {
    color: rowSource.introTitle.textColor,
    fontFamily: mobileFontFamilies.pingFang,
    fontSize: rowSource.introTitle.fontSize,
    fontWeight: '900',
    lineHeight: rowSource.introTitle.size.y,
    textShadowColor: rgba(
      rankingTitleShadow.color!.hex,
      rankingTitleShadow.color!.alpha,
    ),
    textShadowOffset: {
      width: rankingTitleShadow.offset!.x,
      height: rankingTitleShadow.offset!.y,
    },
    textShadowRadius: rankingTitleShadow.radius!,
  },
  hero: {
    alignSelf: 'center',
    backgroundColor: rowSource.surfaces.heroFace.fill.color,
    borderColor: '#FFFFFF',
    borderRadius: rowSource.surfaces.heroFace.cornerRadius,
    borderWidth: 0,
    height: 123,
    justifyContent: 'center',
    paddingHorizontal: 22,
    shadowColor: rowSource.surfaces.heroGroup.effects[0].color!.hex,
    shadowOffset: {
      width: rowSource.surfaces.heroGroup.effects[0].offset.x,
      height: rowSource.surfaces.heroGroup.effects[0].offset.y,
    },
    shadowOpacity: rowSource.surfaces.heroGroup.effects[0].color!.alpha,
    shadowRadius: rowSource.surfaces.heroGroup.effects[0].radius,
    width: '91%',
  },
  heroTitle: {
    ...mobileTypography.title,
    color: mobileColors.primary,
    fontSize: 20,
  },
  heroCopy: {
    ...mobileTypography.caption,
    color: mobileColors.muted,
    marginTop: 4,
  },
  loading: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
    justifyContent: 'center',
  },
  loadingText: {
    ...mobileTypography.body,
    color: mobileColors.muted,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
    paddingTop: 19,
  },
  row: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: rowSource.surfaces.list.fill.color,
    borderBottomColor: rowSource.row.dividerColor,
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 55.813331604003906,
    paddingLeft: 13.738615,
    paddingRight: 13.738615,
    paddingVertical: 10.303956985473633,
  },
  position: {
    color: '#6B7280',
    flexShrink: 0,
    fontFamily: mobileFontFamilies.pingFang,
    fontSize: 12,
    textAlign: 'center',
    width: 24.042665,
  },
  rowCopy: {
    flex: 1,
    marginLeft: 10.30399,
    minWidth: 0,
  },
  name: {
    color: rowSource.name.textColor,
    fontFamily: mobileFontFamilies.pingFang,
    fontWeight:'500',
    fontSize: rowSource.name.fontSize,
    lineHeight:rowSource.name.size.y,
  },
  creator: {
    color: rowSource.summary.textColor,
    fontFamily: mobileFontFamilies.pingFang,
    fontSize: rowSource.summary.fontSize,
    lineHeight:rowSource.summary.size.y,
  },
  availability: {
    flexShrink: 0,
    marginLeft: 8,
    width:rowSource.row.availability.size.x,
    minHeight:rowSource.row.availability.size.y,
    backgroundColor: 'rgba(223,140,255,0.1)',
    borderColor:rowSource.row.availability.borderColor,
    borderWidth:1,
    borderRadius: mobileRadii.pill,
    color: mobileColors.primary,
    fontFamily: mobileFontFamilies.pingFang,
    fontSize: 10,
    lineHeight:20.325333,
    textAlign:'center',
    overflow: 'hidden',
  },
  previewInitial:{flexShrink:0,marginLeft:10.30399,width:rowSource.row.preview.size.x,height:rowSource.row.preview.size.y,borderRadius:rowSource.row.preview.cornerRadius,backgroundColor:'#F4F2FA',justifyContent:'center',alignItems:'center'},
  previewInitialText:{fontFamily:mobileFontFamilies.pingFang,fontSize:16,color:'#7F80A1'},
  moreBlock: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  boundary: {
    color: mobileColors.muted,
    fontFamily: mobileFontFamilies.body,
    fontSize: 11,
  },
  loadMore: {
    alignItems: 'center',
    borderColor: mobileColors.primary,
    borderRadius: mobileRadii.action,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: mobileSpacing.controlMin,
    paddingHorizontal: 20,
  },
  loadMoreLabel: {
    color: mobileColors.primary,
    fontFamily: mobileFontFamilies.emphasis,
    fontSize: 13,
  },
  inlineError: {
    color: mobileColors.danger,
    fontFamily: mobileFontFamilies.body,
    fontSize: 12,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
});
