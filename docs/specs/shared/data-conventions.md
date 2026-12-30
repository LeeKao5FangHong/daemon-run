---
id: data-conventions
title: 資料規範與參數版本
module: shared
covers: [ParamSet]
depends_on: []
status: draft
---

# 資料規範與參數版本

## 單位

- 內部一律用公制基本單位：公尺、秒、m/s、epoch 毫秒（UTC）。
- 時間點在 API 與前端一律是 epoch 毫秒（UTC）。資料庫用 `timestamptz` 以 UTC 儲存，由 API 轉換；各模組資料模型表寫的 epoch 毫秒指的是 API 與前端的型別。
- 只有顯示時才換算成 km/h、配速或英制。
- 欄位名稱帶單位，例如 `distanceM`、`movingSec`、`speedMps`。

## 實體關聯

- User 1→N Activity、UserSession、Notification、UserBadge、Tag、UserConsent；User 1→1 NotificationPref。
- UserConsent N→1 LegalDocument，以（document, version）對應；LegalDocument 是 repo 裡的檔案，不在資料庫。
- Activity 1→N TrackPoint、Segment、EffortSnapshot、ActivityEdit；EffortSnapshot N→1 ParamSet。
- Activity N↔N Tag，經由 ActivityTag 對應。
- DailySummary 以（userId, localDate）彙總。
- Badge 1→N UserBadge、BadgeGrantLog。
- User 1→1 CharacterLook、Wallet；User 1→N UserColor、UserAccessory、WalletLedger、GemOrder、CoinGrant；Accessory 1→N UserAccessory。

各實體欄位見所屬模組：[01 會員](../01-member/README.md)、[02 運動紀錄](../02-activity/README.md)、[03 紀錄查閱](../03-record-view/README.md)、[04 紀錄編修](../04-record-edit/record-edit.md)、[05 通知](../05-notification/notification.md)、[06 徽章](../06-badge/badge.md)、[07 角色系統](../07-character/README.md)。

## 參數版本（ParamSet）

所有可調整的計算參數（MET 表、努力值係數、閒置門檻、每日軟上限等）存成一個版本。每次計算都把使用的版本記在快照上，舊紀錄依快照上的版本重現。

| 欄位      | 型別               | 說明                           |
| --------- | ------------------ | ------------------------------ |
| version   | string             | 例如 2026-11-21.1              |
| createdAt | number（epoch ms） |                                |
| params    | object（JSON）     | 收錄各模組「參數」段的全部數值 |
