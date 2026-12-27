import { type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';
import type { Model } from 'tinyasr';

import { IconButton } from './button';
import { ProgressBar } from './progress-bar';
import { Text } from './text';

import { language, strings } from '@/i18n';
import { downloadSize, modelDetail, modelName, sizeText } from '@/models/catalog';
import { downloadModel, pauseDownload, removeModel, useModel, type ModelState } from '@/models/models';
import { spacing, useColors } from '@/theme';
import { percent } from '@/utils/format';

const t = strings.models;

function statusLine(model: Model, state: ModelState): string {
  const share = percent(state.bytes / state.total, language);
  const size = sizeText(state.total);
  if (state.status === 'pausing') return t.pausing;
  if (state.status === 'downloading') {
    if (state.phase === 'waiting') return t.waiting;
    if (state.phase === 'installing') return t.installing;
    return t.progress(share, size);
  }
  if (state.status === 'absent' && state.bytes > 0) return t.paused(share, size);
  return modelDetail(model, state.status === 'installed' ? model.size : downloadSize(model));
}

type Props = {
  model: Model;
  /** Makes the row itself something to press. */
  onPress?: () => void;
  selected?: boolean;
  /** In place of the button that deletes an installed model. */
  installedEnd?: ReactNode;
};

/** A model with everything that can be done to it. */
export function ModelRow({ model, onPress, selected, installedEnd }: Props) {
  const colors = useColors();
  const state = useModel(model.id);
  const name = modelName(model);
  const { status } = state;
  const running = status === 'downloading' || status === 'pausing';

  const remove = () =>
    Alert.alert(t.removeTitle(name), status === 'installed' ? t.removeBody : undefined, [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: () => void removeModel(model.id) },
    ]);

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessible={onPress !== undefined}
      accessibilityRole={onPress ? 'radio' : undefined}
      accessibilityState={onPress ? { checked: selected } : undefined}
      android_ripple={{ color: colors.line }}
      style={{ paddingStart: spacing.lg, paddingEnd: spacing.sm, paddingVertical: spacing.md, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Text kind="heading">{name}</Text>
          <Text kind="small" color="muted">
            {statusLine(model, state)}
          </Text>
        </View>
        {status === 'installed' && (installedEnd ?? <IconButton icon="delete" color="muted" label={t.remove(name)} onPress={remove} />)}
        {status === 'absent' && (
          <>
            {state.bytes > 0 && <IconButton icon="delete" color="muted" label={t.remove(name)} onPress={remove} />}
            <IconButton
              icon="download"
              color="accent"
              fill="accentSoft"
              label={state.bytes > 0 ? t.resume(name) : t.download(name)}
              onPress={() => void downloadModel(model.id)}
            />
          </>
        )}
        {running && (
          <IconButton icon="pause" color="accent" fill="accentSoft" label={t.pause(name)} disabled={status === 'pausing' || state.phase === 'installing'} onPress={() => pauseDownload(model.id)} />
        )}
      </View>
      {(running || (status === 'absent' && state.bytes > 0)) && (
        <View style={{ paddingEnd: spacing.sm }}>
          <ProgressBar share={state.bytes / state.total} label={name} />
        </View>
      )}
      {state.error && strings.errors[state.error] !== '' && (
        <Text kind="small" color="onWarning" accessibilityLiveRegion="polite" style={{ paddingEnd: spacing.sm }}>
          {strings.errors[state.error]}
        </Text>
      )}
    </Pressable>
  );
}
