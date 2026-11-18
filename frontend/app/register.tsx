import {Redirect,useLocalSearchParams} from 'expo-router';
import {sanitizeNextPath} from '../features/navigation/routePolicy';
export default function RegisterRedirect(){const {next}=useLocalSearchParams();return <Redirect href={{pathname:'/login',params:{next:sanitizeNextPath(next)}}}/>;}
