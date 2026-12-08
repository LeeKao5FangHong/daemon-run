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
      next: '下一步',
      // AC-AUTH-03
      emailTaken: '此信箱已註冊',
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
    },
    verifyCode: {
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
      // 暫定
      title: '註冊成功',
      verified: '已驗證完成',
      createCharacter: '建立角色',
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
