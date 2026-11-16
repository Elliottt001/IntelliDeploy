import { Text, View } from 'react-native';

export default function NativeRenderBaselineUnavailable() {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF3FF' }}>
    <Text selectable>Native render baseline is available only in the native component fixture.</Text>
  </View>;
}
