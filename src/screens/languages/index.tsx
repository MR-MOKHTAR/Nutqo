import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ModelCard } from '@/components/model-card';
import { Text } from '@/components/text';
import { MODELS } from '@/models/catalog';

export function Languages() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
      <Text kind="small" color="muted">
        اینترنت فقط برای دانلود مدل لازم است. اگر وسط کار قطع شود، دانلود از همان‌جا ادامه پیدا می‌کند.
      </Text>
      {MODELS.map((m) => (
        <ModelCard key={m.id} model={m} />
      ))}
      <View style={{ paddingTop: 16, alignItems: 'flex-start' }}>
        <Text kind="small" color="muted">
          اپ Nutqo نرم‌افزار آزاد است و با لایسنس GPL نسخهٔ ۳ یا بالاتر منتشر می‌شود. موتور و مدل‌ها از پروژهٔ متن‌باز TinyASR هستند.
        </Text>
        <Button kind="plain" label="کد Nutqo" onPress={() => void Linking.openURL('https://github.com/MR-MOKHTAR/Nutqo')} />
        <Button kind="plain" label="کد و مدل‌های TinyASR" onPress={() => void Linking.openURL('https://github.com/dkaraush/tinyasr')} />
      </View>
    </ScrollView>
  );
}
