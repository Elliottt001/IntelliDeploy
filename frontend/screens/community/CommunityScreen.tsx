import {usePublicShare} from '../../features/navigation/usePublicShare';
import FeaturedPublication from '../../features/community/FeaturedPublication';
import {useCommunityPosts} from '../../features/community/useCommunityPosts';
import { getSourceMotion } from '../../design/sourceMotionEvidence';
import {useCallback,useRef,useState} from 'react';
import {FlatList,StyleSheet,Text,TextInput,View,useWindowDimensions,type ViewToken} from 'react-native';
import {Stack,useFocusEffect,useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ApiError,type components} from '@intellideploy/api-client';
import {phase1Api} from '../../services/api';
import WorkspacePage,{Action,workspaceStyles} from '../../components/WorkspacePage';
import {CircleAction,EmptyState,ErrorState} from '../../components/mobile';
import CommunityBackground from '../../features/community/CommunityBackground';
import {CommunitySourceHeading,CommunitySourceRail,CommunitySourceControls} from '../../features/community/DiscoveryCard';
import {unavailablePostCopy,toPostCopy} from '../../features/community/communityViewModel';
import {communityEvidence as source} from '../../features/community/communityEvidence';
import {mobileFontFamilies} from '../../theme/typography';
export default function CommunityScreen({library}:{library?:'favorites'|'recent'}){
 const router=useRouter();const publicShare=usePublicShare();const insets=useSafeAreaInsets();const viewport=useWindowDimensions();const narrow=viewport.width-insets.left-insets.right<375;const [query,setQuery]=useState(''),[draftQuery,setDraftQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false),[latestTen,setLatestTen]=useState(false);const posts=useCommunityPosts(!library,query,latestTen?10:undefined);
 const[data,setData]=useState<components['schemas']['PublicationPage']|null>(null);const[error,setError]=useState('');const[loading,setLoading]=useState(false);const[revision,setRevision]=useState(0);
 const busy=useRef(false);const epoch=useRef(0);
 const read=library==='favorites'?phase1Api.listFavorites:library==='recent'?phase1Api.listRecentApps:phase1Api.listPublications;
 const authError=useCallback((exc:unknown)=>{if(exc instanceof ApiError&&exc.status===401){router.replace({pathname:'/login',params:{next:library?'/library/'+library:'/community'}});return true;}return false;},[router,library]);
 useFocusEffect(useCallback(()=>{let active=true;++epoch.current;busy.current=false;setLoading(false);setData(null);setError('');
  if(!library)return()=>{active=false;++epoch.current;};
  read().then(value=>{if(active)setData(value);}).catch(exc=>{if(active&&!authError(exc))setError('应用暂时无法加载，请重试。');});
  return()=>{active=false;++epoch.current;};
 },[read,authError,revision,library]));
 async function more(){if(busy.current||!data?.next_cursor)return;busy.current=true;setLoading(true);setError('');const requestEpoch=epoch.current;
  try{const next=await read(data.next_cursor);if(epoch.current===requestEpoch)setData(current=>({...next,items:[...(current?.items??[]),...next.items]}));}
  catch(exc){if(epoch.current===requestEpoch&&!authError(exc))setError('更多应用加载失败，请重试。');}
  finally{if(epoch.current===requestEpoch){busy.current=false;setLoading(false);}}
 }
 const retry=()=>setRevision(value=>value+1);
 const open=(id:string)=>router.push({pathname:'/community/[id]',params:{id}});
 const readingAnchor=useRef<string|null>(null);
 const onViewableItemsChanged=useRef(({viewableItems}:{viewableItems:ViewToken<components['schemas']['CommunityPostResponse']>[]})=>{
  const first=viewableItems.find(item=>item.isViewable&&item.item)?.item;
  if(first)readingAnchor.current=first.id;
 }).current;
 const viewabilityConfig=useRef({itemVisiblePercentThreshold:20}).current;
 // This optional legacy entry keeps its existing public-detail destinations; dedicated library routes own their folder layout.
 if(library)return <WorkspacePage title={library==='favorites'?'我的收藏':'最近使用'}>{!!error&&<ErrorState message={error} onRetry={retry}/>} {!data&&!error&&<Text style={workspaceStyles.text}>正在读取应用…</Text>}{data?.items.length===0&&<EmptyState title="暂时没有应用" actionLabel="重试" onAction={retry}/>} {data?.items.map(p=><View key={p.id} style={workspaceStyles.card}><Action label={p.name} onPress={()=>open(p.id)}/><Text style={workspaceStyles.text}>{p.summary}</Text><Text style={workspaceStyles.muted}>{p.creator} · {p.available?'正在运行':'暂不可用'}</Text></View>)}{data?.next_cursor&&<Action label={loading?'正在加载…':'加载更多'} disabled={loading} onPress={()=>void more()}/>}</WorkspacePage>;
 return <CommunityBackground insets={insets}>
  <Stack.Screen options={{headerShown:false}}/>
  <View style={styles.header}><CircleAction accessibilityLabel="返回首页" icon="back" sourceMotion={getSourceMotion("825:6672","ON_CLICK")} canonicalTarget="/" onPress={()=>router.push('/')}/><Text style={styles.headerTitle}>广场</Text><CircleAction accessibilityLabel="分享广场公开入口" icon="share" onPress={()=>void publicShare.share({kind:'community',title:'IntelliDeploy 广场'})}/></View>
  {!!publicShare.feedback&&<Text selectable style={styles.unavailableText}>{publicShare.feedback}</Text>}
  <FlatList
   contentContainerStyle={styles.content}
   data={posts.data?.items??[]}
   initialNumToRender={12}
   keyExtractor={post=>post.id}
   ListHeaderComponent={<>
    <View style={[styles.heading,narrow&&{marginBottom:60}]}><CommunitySourceHeading kind="title"/><CommunitySourceHeading kind="subtitle"/><CommunitySourceControls narrow={narrow} onTop={()=>{setLatestTen(true);setQuery('');setDraftQuery('');setSearchOpen(false);}} onSearch={()=>{setSearchOpen(value=>!value);setLatestTen(false);}} onNotifications={()=>router.push('/notifications')}/></View>
    {searchOpen&&<View style={styles.unavailable}>
     <TextInput testID="community-search-input" accessibilityLabel="搜索公开帖子" value={draftQuery} onChangeText={setDraftQuery} maxLength={100} placeholder="标题、正文或作者" style={{minHeight:48,borderWidth:1,borderColor:'#A3B2FF',borderRadius:12,padding:12}}/>
     <Action label="搜索公开帖子" onPress={()=>setQuery(draftQuery.trim())}/>
     <Action label="清空搜索" onPress={()=>{setDraftQuery('');setQuery('');}}/>
     <Action label="关闭搜索" onPress={()=>{setSearchOpen(false);setQuery('');setDraftQuery('');}}/>
    </View>}
    <View style={styles.railWrap}>
     <CommunitySourceRail featured={<FeaturedPublication/>} onAvatarNavigateHome={()=>router.push({pathname:'/',params:{sourceAvatar:'hover'}})} cards={(['primary','standard','square'] as const).map((id,index)=>({id,copy:posts.data?.items[index]?toPostCopy(posts.data.items[index]):unavailablePostCopy,kind:index===0?'tall':index===1?'standard':'square'}))}/>
    </View>
    <View style={styles.unavailable}>
     <Text accessibilityRole="header" style={styles.unavailableTitle}>最新公开帖子</Text>
     <Text style={styles.unavailableText}>{latestTen?'最新十条 · 按发布时间排列，非热度排名':query?`公开帖子搜索：${query} · 按发布时间分页`:'按发布时间排列，非热度排名。下方可阅读全部正文。'}</Text>
     {latestTen&&<Action label="返回全部帖子" onPress={()=>setLatestTen(false)}/>}
    </View>
   </>}
   ListFooterComponent={<View style={styles.feedFooter}>
    {posts.loading&&<Text testID="community-loading" style={styles.unavailableText}>正在读取帖子…</Text>}
    {!!posts.error&&<ErrorState message={posts.error} onRetry={posts.data?()=>void posts.more():posts.retry}/>}
    {posts.data?.items.length===0&&<EmptyState title="暂时没有公开帖子" actionLabel="重试" onAction={posts.retry}/>}
    {!latestTen&&!!posts.data?.next_cursor&&<Action label={posts.loading?'正在加载…':'加载更多帖子'} disabled={posts.loading} onPress={()=>void posts.more()}/>}
   </View>}
   maintainVisibleContentPosition={{minIndexForVisible:0}}
   maxToRenderPerBatch={12}
   onEndReached={()=>{if(!latestTen&&posts.data?.next_cursor)return posts.more();}}
   onEndReachedThreshold={0.4}
   onViewableItemsChanged={onViewableItemsChanged}
   removeClippedSubviews
   renderItem={({item:post})=><View testID={`community-post-${post.id}`} style={styles.post}>
    <Text selectable style={styles.unavailableTitle}>{post.title}</Text>
    <Text selectable style={styles.unavailableText}>{post.author} · {post.created_at.slice(0,10)}</Text>
    <Text selectable style={styles.postBody}>{post.body}</Text>
    {!!post.tags.length&&<Text selectable style={styles.unavailableText}>{post.tags.join(' · ')}</Text>}
   </View>}
   showsVerticalScrollIndicator={false}
   style={{marginHorizontal:-source.rail.transform.m02}}
   testID="community-feed-list"
   viewabilityConfig={viewabilityConfig}
   windowSize={7}
  />
 </CommunityBackground>;
}
const styles=StyleSheet.create({post:{marginHorizontal:source.title.transform.m02-source.rail.transform.m02,marginTop:12,gap:4,borderRadius:16,borderWidth:1,borderColor:'rgba(124,98,255,.18)',backgroundColor:'rgba(255,255,255,.62)',padding:16},postBody:{fontFamily:mobileFontFamilies.body,fontSize:14,lineHeight:22,color:'#494A64'},header:{marginHorizontal:source.title.transform.m02-source.rail.transform.m02,flexDirection:'row',alignItems:'center',justifyContent:'space-between',height:44},headerTitle:{fontFamily:mobileFontFamilies.pingFang,fontWeight:'500',fontSize:16,lineHeight:22,color:'#494A64'},content:{paddingBottom:24,paddingHorizontal:source.rail.transform.m02},heading:{marginLeft:source.title.transform.m02-source.rail.transform.m02,marginTop:17,marginBottom:16},railWrap:{height:source.indicator.transform.m12-source.rail.transform.m12+source.indicator.size.y,marginTop:16},unavailable:{marginHorizontal:source.title.transform.m02-source.rail.transform.m02,marginTop:16,borderRadius:16,borderWidth:1,borderColor:'rgba(124,98,255,.18)',backgroundColor:'rgba(255,255,255,.62)',padding:16},feedFooter:{marginHorizontal:source.title.transform.m02-source.rail.transform.m02,marginTop:12,gap:8},unavailableTitle:{fontFamily:mobileFontFamilies.emphasis,fontSize:15,lineHeight:22,color:'#494A64'},unavailableText:{marginTop:4,fontFamily:mobileFontFamilies.body,fontSize:13,lineHeight:20,color:'#7F80A1'}});
