import { useRouter } from 'expo-router';

import { Banner } from '@/components/banner';
import { language, strings } from '@/i18n';
import { dismissUpdate, downloadUpdate, installUpdate, updates } from '@/updates/updates';
import { digits } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.updates;

/** Says once that there is a newer version; the settings show what becomes of it. */
export function UpdateNotice() {
  const router = useRouter();
  const { release, status, dismissed } = useStore(updates);
  if (!release || dismissed === release.version || (status !== 'idle' && status !== 'ready')) return null;
  const version = digits(release.version, language);
  const ready = status === 'ready';
  const go = () => {
    router.push('/settings');
    void (ready ? installUpdate() : downloadUpdate());
  };
  return <Banner tone="news" message={ready ? t.ready(version) : t.available(version)} action={{ label: ready ? t.install : t.get, onPress: go }} onClose={dismissUpdate} />;
}
