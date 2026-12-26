import { Text, View } from 'react-native';
import { Icon, type IconName } from '../src/icons';
const names: IconName[] = ['plus', 'check', 'close', 'left', 'right', 'more', 'edit', 'trash', 'bell', 'bell-off', 'sound', 'sound-off', 'settings', 'flame'];
const Sheet = ({ bg, ink }: { bg: string; ink: string }) => (
  <View style={{ backgroundColor: bg, padding: 14, gap: 10 }}>
    {[20, 24, 32].map(size => (
      <View key={size} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Text style={{ color: ink, width: 20, fontSize: 12 }}>{size}</Text>
        {names.map(n => <View key={n} style={{ width: 34, alignItems: 'center' }}><Icon name={n} size={size} color={n === 'flame' && size === 24 ? '#C4161C' : ink} /></View>)}
      </View>
    ))}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {names.map(n => <Icon key={n} name={n} size={84} color={ink} />)}
    </View>
  </View>
);
export default function IconsLab() {
  return <View style={{ flex: 1, backgroundColor: '#fff' }}><Sheet bg="#F6F5F1" ink="#23252B" /><Sheet bg="#1B1C20" ink="#ECEAE4" /></View>;
}
