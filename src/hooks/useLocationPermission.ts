import { useEffect, useState } from 'react';

// unknown：瀏覽器不提供查詢（部分舊版瀏覽器）
export type LocationPermission = PermissionState | 'unknown';

// 瀏覽器的定位權限。網頁不能直接開關，只能查詢，或讀一次定位讓瀏覽器跳出詢問
export function useLocationPermission() {
  const [permission, setPermission] = useState<LocationPermission>('unknown');

  useEffect(() => {
    let status: PermissionStatus | undefined;
    let isActive = true;
    const update = () => {
      if (status) setPermission(status.state);
    };
    void navigator.permissions?.query({ name: 'geolocation' }).then(
      (result) => {
        if (!isActive) return;
        status = result;
        status.addEventListener('change', update);
        update();
      },
      () => undefined,
    );
    return () => {
      isActive = false;
      status?.removeEventListener('change', update);
    };
  }, []);

  const request = () =>
    navigator.geolocation?.getCurrentPosition(
      () => setPermission('granted'),
      (error) => {
        if (error.code === error.PERMISSION_DENIED) setPermission('denied');
      },
    );

  return { permission, request };
}
