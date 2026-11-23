import {useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {FigmaGeometry} from '../../components/mobile/FigmaGeometry';
export default function PaintCoordinatesFixture(){
 const [wide,setWide]=useState(false);
 return <View>
  <View testID="paint-coordinate-region" style={{width:100,height:50}}>
   <FigmaGeometry width={100} height={50} prefix="paint-coordinate" geometry={[{sourceNodeId:'99000:1',sourceSize:{x:100,y:50},path:`M0 0 H${wide?50:20} V30 H0 Z`,opacity:1,paint:{type:'GRADIENT_LINEAR',opacity:1,variableIds:[],transform:'matrix(1 0 0 1 0 0)',gradientStops:[{position:0,color:'#FF0000',opacity:1,variableIds:[]},{position:1,color:'#0000FF',opacity:1,variableIds:[]}]}}]}/>
  </View>
  <Pressable testID="paint-path-wider" onPress={()=>setWide(!wide)}><Text>Change diagnostic path bounds</Text></Pressable>
 </View>;
}
