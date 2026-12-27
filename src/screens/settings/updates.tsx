import { View } from 'react-native';

import { Button, IconButton } from '@/components/button';
import { Card } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { language, strings } from '@/i18n';
import { sizeText } from '@/models/catalog';
import { recognition } from '@/speech/recognition';
import { spacing } from '@/theme';
import { allowInstall, checkForUpdate, downloadUpdate, installUpdate, pauseUpdate, updates } from '@/updates/updates';
import { digits, percent } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.updates;

/** Looks for a newer version of the app, downloads it and has it installed. */
export function Updates() {
  const { release, status, phase, bytes, checked, allowed, error } = useStore(updates);
  const recording = useStore(recognition).mode !== 'idle';
  const running = status === 'downloading' || status === 'pausing';

  const title = () => {
    if (status === 'checking') return t.checking;
    if (!release) return checked > 0 ? t.current : t.unchecked;
    const version = digits(release.version, language);
    return status === 'ready' ? t.ready(version) : t.available(version);
  };
  const detail = () => {
    if (!release) return null;
    const share = percent(bytes / release.size, language);
    const size = sizeText(release.size);
    if (status === 'pausing') return strings.models.pausing;
    if (status === 'downloading') return phase === 'waiting' ? strings.models.waiting : phase === 'installing' ? t.checking : strings.models.progress(share, size);
    return status === 'idle' && bytes > 0 ? strings.models.paused(share, size) : size;
  };

  return (
    <>
      <Card>
        <View style={{ minHeight: 60, paddingStart: spacing.lg, paddingEnd: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text>{title()}</Text>
              {detail() && (
                <Text kind="small" color="muted">
                  {detail()}
                </Text>
              )}
            </View>
            {!release && <Button label={t.check} disabled={status === 'checking'} onPress={() => void checkForUpdate()} />}
            {release && status === 'idle' && <IconButton icon="download" color="accent" fill="accentSoft" label={bytes > 0 ? t.resume : t.download} onPress={() => void downloadUpdate()} />}
            {running && <IconButton icon="pause" color="accent" fill="accentSoft" label={t.pause} disabled={status === 'pausing' || phase === 'installing'} onPress={pauseUpdate} />}
            {status === 'ready' && allowed && !recording && <Button kind="filled" label={t.install} onPress={() => void installUpdate()} />}
          </View>
          {release && (running || (status === 'idle' && bytes > 0)) && <ProgressBar share={bytes / release.size} label={t.title} />}
          {status === 'ready' && recording && (
            <Text kind="small" color="muted">
              {t.busy}
            </Text>
          )}
          {status === 'ready' && !allowed && !recording && (
            <>
              <Text kind="small">{t.allowBody}</Text>
              <Button kind="filled" label={t.allow} onPress={allowInstall} />
            </>
          )}
          {error && (
            <Text kind="small" color="onWarning" accessibilityLiveRegion="polite">
              {error === 'check' ? t.checkFailed : strings.errors[error]}
            </Text>
          )}
        </View>
      </Card>
      <Text kind="small" color="muted" style={{ paddingHorizontal: spacing.sm }}>
        {t.note}
      </Text>
    </>
  );
}
