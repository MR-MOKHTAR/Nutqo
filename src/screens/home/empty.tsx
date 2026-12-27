import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ModelRow } from '@/components/model-row';
import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { SUGGESTED } from '@/models/catalog';
import { MAX_WIDTH, spacing } from '@/theme';

const t = strings.studio;

/** What the paper says while there is no text: how to start. */
export function Empty({ ready }: { ready: boolean }) {
  const router = useRouter();
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
      <View style={{ gap: spacing.sm }}>
        <Text kind="title">{ready ? t.readyTitle : t.noModelTitle}</Text>
        <Text color="muted">{ready ? t.readyBody : t.noModelBody}</Text>
      </View>
      {!ready && (
        <View style={{ gap: spacing.sm }}>
          <Card>
            <ModelRow model={SUGGESTED[0]} />
          </Card>
          <Button kind="plain" label={t.allModels} onPress={() => router.push('/models')} />
        </View>
      )}
    </ScrollView>
  );
}
