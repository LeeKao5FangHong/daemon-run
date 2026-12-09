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
    components: '元件展示',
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
  toast: {
    deleted: '刪除成功',
    created: '建立成功',
    saved: '已成功儲存',
  },
  calendar: {
    previousMonth: '上個月',
    nextMonth: '下個月',
    month: (year: number, month: number) => `${year} 年 ${month} 月`,
    weekday: ['日', '一', '二', '三', '四', '五', '六'],
  },
  history: {
    gridLabel: '運動紀錄圖鑑',
    toGrid: '切換為圖鑑檢視',
    toList: '切換為清單檢視',
    title: '運動紀錄查詢',
    search: '搜尋紀錄',
    searchPlaceholder: '搜尋標題、標籤',
    searchOverlay: {
      clearInput: '清除輸入',
      tags: '偵測到標籤',
      byKeyword: '以關鍵字搜尋',
      searchFor: (keyword: string) => `搜尋「${keyword}」`,
      recent: '最近搜尋',
      remove: (keyword: string) => `移除「${keyword}」`,
    },
    filter: '篩選',
    filterSheet: {
      title: '篩選條件',
      close: '收起篩選條件',
      type: '運動類型',
      allTypes: '全部',
      dateRange: '日期範圍',
      startDate: '開始日期',
      endDate: '結束日期',
      distance: '距離（km）',
      minDistance: '最小距離',
      maxDistance: '最大距離',
      kmRange: (min: number, max: number) => `${min} – ${max} km`,
      longest: (km: number) => `${km} km（最高紀錄）`,
      mood: '運動心情',
      reset: '重設',
      apply: '套用篩選',
    },
    datePicker: {
      title: '選擇日期範圍',
      close: '收起日期選擇',
      start: '開始',
      end: '結束',
      cancel: '取消',
      confirm: '確定',
    },
    create: '建立',
    clear: '清除',
    select: '選取',
    delete: '刪除',
    cancel: '取消',
    selectRecord: (title: string) => `選取 ${title}`,
    deleteTitle: (count: number) => `刪除 ${count} 筆紀錄？`,
    deleteDescription: '刪除後會移到「最近刪除」，30 天內可以還原。',
    deleteError: '刪除失敗，請稍後再試',
    sortBy: '排序方式',
    sortSheet: {
      close: '收起排序方式',
      by: '排序依據',
      order: '順序',
      apply: '套用',
      defaultLabel: '預設',
      names: { date: '日期', distance: '距離', kcal: '熱量' },
      descending: {
        date: '由新到舊（降序）',
        distance: '由遠到近（降序）',
        kcal: '由高到低（降序）',
      },
      ascending: {
        date: '由舊到新（升序）',
        distance: '由近到遠（升序）',
        kcal: '由低到高（升序）',
      },
    },
    emptyTitle: '還沒有運動紀錄',
    emptyDescription: '新增第一筆，就能在這裡看到',
    add: '新增紀錄',
    // 只用篩選條件、沒有搜尋文字時不帶引號
    noResultTitle: (keyword: string) =>
      keyword ? `查無符合「${keyword}」的紀錄` : '查無符合的紀錄',
    noResultDescription: '換個關鍵字，或調整篩選條件試試看',
    clearFilters: '清除條件',
    hidden: '已隱藏',
    today: '今天',
    yesterday: '昨天',
    desktopTitle: '運動紀錄列表',
    loadMoreError: '載入更多紀錄失敗',
    reachedBottom: '滑到底啦 >< 正在努力尋找資料中...',
    endReached: '已經到底啦！快去運動吧！',
    showHidden: '顯示已隱藏',
    backToTop: '回最頂',
    mood: { happy: '開心', neutral: '普通', sad: '難過' },
    listLabel: '運動紀錄列表',
    detail: '詳細 ›',
  },
  unit: {
    m: 'm',
    kg: 'kg',
    km: 'km',
    kcal: 'kcal',
    speed: 'km/h',
    pace: '/km',
  },
  // 建立紀錄（#31，外觀先做）
  record: {
    createTitle: '建立紀錄',
    create: '建立',
    cancel: '取消',
    confirm: '確定',
    today: '跳轉到今日',
    closePicker: '收起選擇畫面',
    createError: '建立失敗，請稍後再試',
    save: '儲存',
    restore: '復原',
    saveError: '儲存失敗，請稍後再試',
    confirmSaveTitle: '確認儲存變更？',
    confirmSaveDescription: '紀錄將以目前的內容更新',
    fromTrack: '時間與距離由軌跡計算，無法修改',
    sourceLocked: '以下無法修改',
    tooShort: '未滿 10 分鐘不能儲存，請改用刪除',
    confirmTitle: '確認建立紀錄？',
    confirmUntitledTitle: '尚未填寫標題，\n確認建立紀錄？',
    confirmDescription: '紀錄將新增到你的運動紀錄',
    confirmUntitledDescription: (title: string) => `將以「${title}」作為標題`,
    fields: {
      title: '紀錄標題',
      type: '運動類型',
      mood: '心情',
      start: '開始時間',
      end: '結束時間',
      distance: '距離 (km)',
      note: '備註',
      tags: '標籤',
      autoCalc: '自動計算',
      paceSpeed: '配速 / 時速',
      kcal: '消耗熱量(kcal)',
      source: '資料來源',
    },
    required: '必填',
    distanceHint: '最多輸入小數點後二位數',
    endBeforeStart: '結束時間 需晚於 開始時間',
    moreOptions: '顯示更多選項',
    lessOptions: '收起更多選項',
    pickerDate: '日期',
    pickerHour: '時',
    pickerMinute: '分',
    datePickerTitle: '選擇日期',
    closeDatePicker: '收起日期選擇',
    weekday: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'],
  },
  // 紀錄詳情（#34）
  detail: {
    title: '紀錄詳情',
    stats: {
      distance: '距離',
      time: '時間',
      pace: '配速',
      speed: '速度',
      kcal: '熱量',
      ascent: '爬升',
    },
    note: '備註',
    routeMap: '路線地圖',
    routeMapFailed: '載入失敗',
    share: '分享',
    copyStatsHint: '點擊複製',
    copied: '已複製成功',
    copyFailed: '複製失敗',
    deleteTitle: '刪除本筆紀錄？',
    shareMenu: '分享選項',
    shareToApp: '分享到其他 App',
    downloadPdf: '下載成 PDF',
    copyLink: '複製連結',
    linkCopied: '已複製連結',
    sourceLabel: (source: string) => `資料來源：${source}`,
    source: {
      web_gps: '網頁 GPS',
      gpx: 'GPX 檔案',
      fit: 'FIT 檔案',
      healthkit: 'Apple Watch',
      manual: '手動輸入',
    },
    // 刪除、編輯屬 #36，先保留設計稿的外觀
    delete: '刪除',
    edit: '編輯紀錄',
    breakdown: {
      title: '熱量明細',
      band: '速度區間',
      minutes: '分鐘',
      met: 'MET',
      kcal: '小計',
      weight: '體重',
      total: '合計',
      below: (max: number) => `${max} km/h 以下`,
      above: (min: number) => `${min} km/h 以上`,
      between: (min: number, max: number) => `${min}–${max} km/h`,
    },
    segments: {
      title: '未計入的區段',
      overSpeed: (activityName: string) => `這段速度超過${activityName}上限，未計入`,
      idle: '這段沒有移動，未計入',
    },
    notFoundTitle: '找不到這筆紀錄',
    notFoundDescription: '這筆紀錄不存在，或已經被刪除',
    backToHistory: '回到運動紀錄',
  },
  // 元件展示頁的標題與範例文字
  showcase: {
    sections: {
      button: '按鈕',
      form: '表單',
      card: '卡片',
      dialog: '對話框與提示條',
      state: '空資料、載入中與錯誤',
      activity: '活動類型與數值',
      icon: '圖示',
    },
    button: {
      primary: '主要',
      secondary: '次要',
      sky: '天藍',
      white: '白色',
      danger: '刪除',
      alert: '警告',
      disabled: '停用',
    },
    form: {
      nickname: '暱稱',
      nicknameHint: '請輸入暱稱',
      valid: '格式正確',
      error: '這個欄位必填',
      activity: '運動類型',
      choose: '請選擇',
      reminder: '每日提醒',
      agree: '我已閱讀說明',
    },
    card: {
      basic: '一般卡片',
      clickable: '可點擊卡片',
      disabled: '停用卡片',
      error: '同步失敗，點一下重試',
    },
    dialog: {
      warning: '警告對話框',
      delete: '刪除對話框',
      success: '成功對話框',
      error: '錯誤對話框',
      description: '這是對話框的說明文字。',
      cancel: '取消',
      confirm: '確認',
      successToast: '成功提示條',
      errorToast: '錯誤提示條',
      saved: '儲存成功',
      failed: '儲存失敗',
    },
    state: {
      emptyTitle: '還沒有運動紀錄',
      emptyDescription: '新增第一筆，就能在這裡看到',
      emptyAction: '新增紀錄',
    },
    stat: {
      distance: '距離',
      time: '時間',
      calories: '熱量',
      kcal: '大卡',
    },
  },
  // 數值的單位文字（design-system.md「數值顯示」），由 lib/units.ts 組合
  units: {
    km: 'km',
    mi: 'mi',
    perKm: '/km',
    perMi: '/mi',
    kmPerHour: 'km/h',
    milesPerHour: 'mph',
    kg: 'kg',
    lb: 'lb',
  },
  unitSystem: {
    metric: '公制',
    imperial: '英制',
  },
  gender: {
    male: '男',
    female: '女',
    undisclosed: '不透露',
  },
  // 個人資料與偏好（01-member/profile.md）
  user: {
    fields: {
      nickname: '暱稱',
      gender: '性別',
      heightCm: '身高（cm）',
      weight: (unit: string) => `體重（${unit}）`,
      timezone: '時區',
      unitSystem: '單位',
      defaultActivityType: '預設活動類型',
      weeklyGoalCount: '每週目標次數',
    },
    validation: {
      nicknameRequired: '請輸入暱稱',
      genderRequired: '請選擇性別',
      // AC-PROF-03 的文字
      heightRange: '請輸入 100–250 cm',
      weightRange: '請輸入 20–200 kg',
      timezoneRequired: '請選擇時區',
      weeklyGoalRange: '請輸入 1–7 次',
    },
  },
  // 註冊、登入與忘記密碼（auth.md）；標「暫定」者規格沒有定，見 28-email-auth design.md
  auth: {
    password: {
      show: '顯示密碼',
    },
    submitting: '送出中',
    // 註冊、忘記密碼共用的一般錯誤，暫定（NFR-COM-08）
    errors: {
      rateLimited: '操作太頻繁，請稍後再試',
      failed: '發生錯誤，請稍後再試',
    },
    fields: {
      email: '信箱',
      password: '密碼',
      confirmPassword: '確認密碼',
    },
    validation: {
      // AC-AUTH-01
      emailInvalid: '信箱格式不正確',
      // 依設計稿 30_Register_Error
      passwordRule: '至少 8 碼，需包含英文與數字',
      passwordMismatch: '兩次輸入的密碼不一致',
      // 以下暫定
      emailRequired: '請輸入信箱',
      passwordRequired: '請輸入密碼',
    },
    // 密碼規則清單，依設計稿 04_Register、28_Password_Invalid
    passwordRules: {
      title: '密碼規則',
      invalidTitle: '密碼尚未符合規則',
      minLength: '至少 8 個字元',
      letterAndDigit: '包含英文與數字',
      match: '兩次輸入一致',
      // 螢幕閱讀器用，暫定
      met: '已符合',
      unmet: '未符合',
    },
    register: {
      // 依設計稿 04_Register
      title: '建立帳號',
      subtitle: '開啟你的運動之旅',
      next: '下一步',
      // AC-AUTH-03
      emailTaken: '此信箱已註冊',
      // 依設計稿 29_Register_Duplicate
      emailTakenDescription: '這個信箱已經建立過帳號，要直接登入嗎？',
      goToLogin: '前往登入',
      changeEmail: '換一個信箱',
    },
    login: {
      // 依設計稿 03_Login、23_Login_Error
      title: '回來繼續你的冒險',
      submit: '登入',
      failedToast: '登入失敗，請檢查帳號密碼',
      // AC-AUTH-08
      failed: '信箱或密碼錯誤，請再試一次',
      // AC-AUTH-09
      locked: '請 15 分鐘後再試',
      // 暫定
      unknownError: '登入失敗，請稍後再試',
      // 依設計稿 03_Login
      forgotPassword: '忘記密碼？',
      noAccount: '還沒有帳號？',
      register: '立即註冊',
    },
    // 依設計稿 24_Forgot_Password；「手機或」依規格拿掉（只做信箱）
    forgotPassword: {
      title: '忘記密碼',
      description: '輸入註冊時的信箱，我們會寄送 6 位數驗證碼給你',
      submit: '發送驗證碼',
    },
    // 依設計稿 27_New_Password
    resetPassword: {
      title: '設定新密碼',
      password: '輸入新密碼',
      confirmPassword: '再次輸入新密碼確認',
      submit: '完成',
      // AC-AUTH-13 只寫「顯示完成」，文字暫定
      done: '密碼已重設，請用新密碼登入',
    },
    profile: {
      // AC-AUTH-14
      submit: '完成設定',
    },
    emailVerify: {
      // AC-AUTH-05
      message: '請到信箱驗證',
      // 暫定
      resend: '重寄驗證信',
      resent: '驗證信已重寄',
      // 登入時信箱未驗證（規格缺漏，2026-12-09 與使用者確認）
      notVerified: '請先到信箱完成驗證',
    },
    verifyCode: {
      // 依設計稿 25_Verify_Code；「驗證碼已寄至」為 AC-AUTH-11
      title: '輸入驗證碼',
      sentTo: (maskedEmail: string) => `驗證碼已寄至 ${maskedEmail}`,
      submit: '確認',
      // AC-AUTH-12 只寫「已失效」，後半句暫定
      expired: '驗證碼已失效，請重新申請',
      label: '驗證碼',
      digit: (index: number) => `驗證碼第 ${index} 位`,
      // AC-AUTH-15
      wrong: (remaining: number) => `驗證碼錯誤，請重新輸入（剩餘 ${remaining} 次）`,
      // AC-AUTH-16；依設計稿 25_Verify_Code、26_Verify_Code_Error
      resend: '重新發送驗證碼',
      resendIn: (seconds: number) => `沒收到？ ${seconds} 秒後可重新發送`,
    },
    logout: {
      // 暫定
      label: '登出',
      failed: '登出失敗，請稍後再試',
    },
    stepper: {
      label: '註冊步驟',
      // 暫定
      steps: ['帳號資料', '建立角色'],
      progress: (current: number, total: number) => `第 ${current} 步，共 ${total} 步`,
    },
    success: {
      // 依設計稿 31_Register_Success
      title: '註冊成功！',
      subtitle: '接下來，一起建立屬於你的冒險角色吧',
      // AC-AUTH-06
      verified: '已驗證完成',
      createCharacter: '建立角色',
    },
    // 驗證信連結失效，暫定
    verifyEmail: {
      invalidTitle: '驗證連結已失效',
      invalidDescription: '連結可能已過期或已使用過',
      register: '重新註冊',
      goToLogin: '前往登入',
    },
    addToHome: {
      title: '加到主畫面',
      // 暫定
      description: '把 App 加到主畫面，下次可以直接開啟',
      accept: '立即加入',
      dismiss: '稍後再說',
    },
  },
} as const;
