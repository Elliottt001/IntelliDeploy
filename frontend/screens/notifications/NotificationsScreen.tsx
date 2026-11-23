import {FlatList,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import AuthSupportPage,{supportStyles as styles} from '../../features/auth/AuthSupportPage';
import {useTaskNotifications} from '../../features/notifications/useTaskNotifications';
import {Action} from '../../components/WorkspacePage';
const names:Record<string,string>={QUEUED:'等待处理',RUNNING:'正在处理',WAITING_USER:'等待补充信息',PAUSED_QUOTA:'等待补充额度',SUCCEEDED:'已完成',FAILED:'处理失败',CANCELLED:'已取消'};
export default function NotificationsScreen(){
 const router=useRouter(),data=useTaskNotifications();
 const footer=<View style={{gap:16}}>
  <Action label="账号与设置" onPress={()=>router.push('/settings')}/>
  <Action label="刷新任务更新" disabled={data.loading} onPress={data.retry}/>
 </View>;
 return <AuthSupportPage title="任务更新" renderScroll={(header,contentStyle)=><FlatList testID="support-scroll" style={{flex:1}} contentContainerStyle={[contentStyle,{gap:16}]} keyboardShouldPersistTaps="handled"
   data={data.rows} keyExtractor={row=>row.key} initialNumToRender={10} maxToRenderPerBatch={10} windowSize={5} maintainVisibleContentPosition={anchor}
   ListHeaderComponent={<View style={{gap:16}}>{header}</View>} ListFooterComponent={footer}
   renderItem={({item:row})=><View testID={`notification-${row.jobId}`} style={{gap:8}}>
   <Text style={styles.text}>{row.appName} · {names[row.status]??row.status} · {data.read.has(row.key)?'已读':'未读'}</Text>
   <Text style={styles.text}>{row.updatedAt}</Text>
   <Action label={`查看${row.appName}`} onPress={()=>{void data.markRead(row.key);router.push({pathname:'/app-detail/[id]',params:{id:row.appId}});}}/>
  </View>} /> }>
  <Text style={styles.text}>仅显示当前账号已有任务状态，不是评论、点赞或系统推送。读取范围最多 100 个应用，按任务实际更新时间排列。</Text>
  {data.loading&&<Text style={styles.text}>正在读取任务更新…</Text>}
  {!!data.error&&<Text accessibilityRole="alert" style={styles.error}>{data.error}</Text>}
  {!data.loading&&!data.error&&!data.rows.length&&<Text style={styles.text}>暂无任务更新</Text>}
 </AuthSupportPage>;
}

const anchor={minIndexForVisible:0};
