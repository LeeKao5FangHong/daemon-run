import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

import type * as TurnstileWidgetModule from '@/components/TurnstileWidget';
import { badgeApi } from '@/features/badge/api';
import { sampleBadgeApi } from '@/features/badge/api.sample';
import { characterApi, shopApi, type CharacterApi, type ShopApi } from '@/features/character/api';
import {
  resetSampleCharacter,
  sampleCharacterApi,
  sampleShopApi,
} from '@/features/character/api.sample';
import { friendApi, type FriendApi } from '@/features/friend/api';
import { sampleFriendApi } from '@/features/friend/api.sample';
import { activityApi, type ActivityApi } from '@/features/history/api';
import { sampleActivityApi } from '@/features/history/api.sample';
import { setTourAutoStart } from '@/lib/tourStore';

import { installIntersectionObserver, resetIntersectionObservers } from './intersection';
import { turnstileDouble } from './turnstileDouble';

type TurnstileModule = typeof TurnstileWidgetModule;

// 機器人驗證元件換成測試替身，不載入 Cloudflare 的 script（TurnstileWidget.test.tsx 自己 unmock）
vi.mock('@/components/TurnstileWidget', async (importOriginal) => ({
  ...(await importOriginal<TurnstileModule>()),
  TurnstileWidget: (await import('./turnstileDouble')).TurnstileWidget,
}));
beforeEach(() => turnstileDouble.reset());

// 沒有開啟 Vitest globals，需要自己在每個測試後清除 render 的畫面
afterEach(() => {
  cleanup();
  resetIntersectionObservers();
});

installIntersectionObserver();

// 其他畫面的測試不跳第一次進入的導覽；導覽自己的測試再打開
setTourAutoStart(false);

// activityApi 接的是後端；元件測試預設改用範例實作，不發出 fetch。
// 測試裡再 vi.spyOn 同一個方法即可改成自己的回應。先複製一份，避免 spy 呼叫到自己
const sampleMethods: ActivityApi = { ...sampleActivityApi };
const sampleGetBadges = sampleBadgeApi.getBadges.bind(sampleBadgeApi);
const sampleCharacter: CharacterApi = { ...sampleCharacterApi };
const sampleShop: ShopApi = { ...sampleShopApi };
const sampleFriendMethods: FriendApi = { ...sampleFriendApi };
beforeEach(() => {
  for (const name of Object.keys(sampleMethods) as (keyof ActivityApi)[]) {
    vi.spyOn(activityApi, name).mockImplementation(
      sampleMethods[name] as (...args: unknown[]) => Promise<never>,
    );
  }
  // badgeApi 也接後端，同樣預設改用範例版
  vi.spyOn(badgeApi, 'getBadges').mockImplementation(sampleGetBadges);
  vi.spyOn(badgeApi, 'clearMyBadges').mockResolvedValue(undefined);
  // 角色系統（#142）也接後端；每個測試從範例的初始狀態開始
  resetSampleCharacter();
  for (const name of Object.keys(sampleCharacter) as (keyof CharacterApi)[]) {
    vi.spyOn(characterApi, name).mockImplementation(
      sampleCharacter[name] as (...args: unknown[]) => Promise<never>,
    );
  }
  for (const name of Object.keys(sampleShop) as (keyof ShopApi)[]) {
    vi.spyOn(shopApi, name).mockImplementation(
      sampleShop[name] as (...args: unknown[]) => Promise<never>,
    );
  }
  // friendApi 也接後端，同樣預設改用範例版
  for (const name of Object.keys(sampleFriendMethods) as (keyof FriendApi)[]) {
    vi.spyOn(friendApi, name).mockImplementation(
      sampleFriendMethods[name] as (...args: unknown[]) => Promise<never>,
    );
  }
});

// jsdom 還沒有實作 <dialog> 的開關方法
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.show ??= function show(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false;
};
