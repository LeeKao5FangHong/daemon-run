// 介面文字集中在這裡，不寫死在元件（NFR-COM-11）
export const zhTW = {
  app: {
    // 產品名稱未定（P-3），先用 repo 名稱
    name: 'daemon-run',
    placeholder: '專案骨架已建立，功能開發中。',
  },
  nav: {
    main: '主要導覽',
    back: '返回',
    openMenu: '開啟選單',
    closeMenu: '關閉選單',
    menu: '選單',
    home: '首頁',
    history: '運動紀錄',
    trends: '趨勢',
    badges: '徽章',
    notifications: '通知',
    profile: '個人資料與設定',
    unread: (count: number) => `通知，${count} 則未讀`,
  },
  state: {
    loading: '載入中',
    errorTitle: '資料載入失敗',
    errorDescription: '請檢查網路連線後再試一次',
    retry: '重試',
  },
  activityType: {
    walk: '健走',
    run: '跑步',
    ride: '自行車',
  },
  stat: {
    empty: '—',
  },
} as const;
