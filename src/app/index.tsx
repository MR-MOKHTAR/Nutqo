import { Home } from '@/screens/home';
import { Welcome } from '@/screens/welcome';
import { settings } from '@/settings';

export default function HomeRoute() {
  return settings.get().language ? <Home /> : <Welcome />;
}
