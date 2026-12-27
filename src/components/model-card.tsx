import { Alert, View } from 'react-native';

import { Button } from './button';
import { Icon } from './icon';
import { Notice } from './notice';
import { ProgressBar } from './progress-bar';
import { Text } from './text';

import type { CatalogModel } from '@/models/catalog';
import { downloadModel, models, pauseDownload, removeModel, type ModelState } from '@/models/models';
import { useTheme } from '@/theme';
import { errorMessage } from '@/utils/errors';
import { megabytes, percent } from '@/utils/format';
import { useStore } from '@/utils/store';

function statusLine(s: ModelState): string {
  const share = `${percent(s.bytes / s.total)} از ${megabytes(s.total)}`;
  switch (s.status) {
    case 'unknown':
      return ' ';
    case 'installed':
      return 'روی گوشی است و بدون اینترنت کار می‌کند';
    case 'pausing':
      return 'در حال توقف…';
    case 'downloading':
      if (s.phase === 'installing') return 'در حال آماده‌سازی…';
      return s.phase === 'waiting' ? `${share}، در انتظار اینترنت…` : share;
    case 'absent':
      return s.bytes > 0 ? `${share} دانلود شده` : megabytes(s.total);
  }
}

/** One language: its state on this phone and what can be done with it. */
export function ModelCard({ model }: { model: CatalogModel }) {
  const theme = useTheme();
  const s = useStore(models).models[model.id];
  const started = s.status !== 'installed' && (s.bytes > 0 || s.status === 'downloading');

  const remove = () =>
    Alert.alert(`حذف مدل ${model.name}`, 'برای استفادهٔ دوباره باید از نو دانلودش کنی.', [
      { text: 'انصراف', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => void removeModel(model.id) },
    ]);

  return (
    <View style={{ gap: 12, padding: 16, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text kind="title" style={{ flex: 1 }}>
          {model.name}
        </Text>
        {s.status === 'installed' && <Icon name="check" color="accent" />}
      </View>
      {started && <ProgressBar share={s.bytes / s.total} label={`دانلود مدل ${model.name}`} />}
      <Text kind="small" color="muted">
        {statusLine(s)}
      </Text>
      {s.error && <Notice message={errorMessage(s.error)} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {s.status === 'absent' && (
          <Button kind="filled" icon="download" label={s.bytes > 0 ? 'ادامهٔ دانلود' : 'دانلود'} onPress={() => void downloadModel(model.id)} />
        )}
        {(s.status === 'downloading' || s.status === 'pausing') && (
          <Button icon="pause" label="توقف" disabled={s.status === 'pausing'} onPress={() => pauseDownload(model.id)} />
        )}
        {(s.status === 'installed' || (s.status === 'absent' && s.bytes > 0)) && <Button kind="plain" icon="delete" label="حذف" onPress={remove} />}
      </View>
    </View>
  );
}
