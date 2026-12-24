import { useEffect } from 'react';
import { RouterProvider } from 'react-router/dom';

import { ErrorToastHost } from '@/components/ErrorToastHost';

import { listenAndroidBackButton } from './androidBackButton';
import { listenAppUrlOpen } from './appUrlOpen';
import { Providers } from './providers';
import { router } from './router';
import { SoundHost } from './SoundHost';

export function App() {
  useEffect(() => listenAppUrlOpen((path) => void router.navigate(path)), []);
  useEffect(() => listenAndroidBackButton(() => router.state.location.pathname), []);

  return (
    <Providers>
      <RouterProvider router={router} />
      <ErrorToastHost />
      <SoundHost />
    </Providers>
  );
}
