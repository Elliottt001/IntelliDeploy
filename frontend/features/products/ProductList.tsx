import {useCallback, type ReactElement} from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { mobileColors } from '../../theme/tokens';
import { mobileFontFamilies } from '../../theme/typography';
import { ProductArtwork, ProductMessage } from './ProductFolder';

type ProductItem = { id: string; name: string; status: string; summary?: string; creator?: string };
export function ProductList({ items, onOpen, onShare, header, footer }: { header?: ReactElement; footer?: ReactElement; items: readonly ProductItem[]; onOpen: (id: string) => void; onShare?: (id:string)=>void }) {
  const renderItem=useCallback(({item}:{item:ProductItem})=><View style={styles.item}><Pressable accessibilityRole="button" onPress={() => onOpen(item.id)} style={styles.row} testID={`product-row-${item.id}`}>
    <ProductArtwork name={item.name} />
    <View style={styles.copy}>
      <Text style={styles.name}>{item.name}</Text>
      {item.summary ? <Text style={styles.summary}>{item.summary}</Text> : null}
      {item.creator ? <Text style={styles.summary}>{item.creator}</Text> : null}
      <Text style={styles.status}>{item.status}</Text>
    </View>
  </Pressable>{onShare&&<Pressable accessibilityRole="button" testID={`share-publication-${item.id}`} style={{minHeight:44,minWidth:44,padding:12}} onPress={()=>onShare(item.id)}><Text style={styles.summary}>分享公开入口</Text></Pressable>}</View>,[onOpen,onShare]);
  return <FlatList data={items} keyExtractor={item=>item.id} renderItem={renderItem} ListHeaderComponent={header} ListFooterComponent={footer} ListEmptyComponent={<ProductMessage>这个文件夹还没有应用</ProductMessage>} initialNumToRender={10} maxToRenderPerBatch={10} windowSize={5} maintainVisibleContentPosition={anchor} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={styles.list} />;
}
const anchor={minIndexForVisible:0};
const styles = StyleSheet.create({
  list: { flexGrow:1, paddingTop:40, paddingBottom:24 },
  item: { marginTop:12 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 68, minWidth: 44, padding: 12, backgroundColor: 'rgba(255,255,255,0.65)', borderRadius: 20 },
  copy: { flex: 1, minWidth: 0 },
  name: { color: mobileColors.text, fontFamily: mobileFontFamilies.emphasis, fontSize: 15, lineHeight: 22 },
  summary: { color: mobileColors.text, fontFamily: mobileFontFamilies.body, fontSize: 13, lineHeight: 20 },
  status: { color: mobileColors.muted, fontFamily: mobileFontFamilies.body, fontSize: 12, lineHeight: 18 },
});
