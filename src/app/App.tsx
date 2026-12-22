import { RouterProvider } from 'react-router/dom';

import { ErrorToastHost } from '@/components/ErrorToastHost';

import { Providers } from './providers';
import { router } from './router';
import { SoundHost } from './SoundHost';

export function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
      <ErrorToastHost />
      <SoundHost />
    </Providers>
  );
}
