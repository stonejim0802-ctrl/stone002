import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AppLanguage = 'zh-Hant' | 'zh-Hans' | 'en' | 'ja' | 'ko';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  shortLabel: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'zh-Hant', label: '繁體中文', shortLabel: '繁中' },
  { code: 'zh-Hans', label: '简体中文', shortLabel: '简中' },
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'ja', label: '日本語', shortLabel: '日本語' },
  { code: 'ko', label: '한국어', shortLabel: '한국어' },
] as const;

const STORAGE_KEY = 'lumina_language_v1';

type TranslationDict = {
  navDiscover: string;
  navChats: string;
  navStudio: string;
  navCreate: string;
  loginAndSettings: string;
  localModeLogin: string;
  loggingIn: string;
  accountSignedIn: string;
  modeLocalShort: string;
  modeCloudShort: string;
  menuPreferences: string;
  menuIntroAndStorage: string;
  menuSetupVault: string;
  menuManageVault: string;
  menuUnlockVault: string;
  menuSignOut: string;
  heroEyebrowDefault: string;
  heroEyebrowPersonal: string;
  heroHeadlinePrefix: string;
  heroHeadlineSuffix: string;
  heroSubtitle: string;
  heroStartChatPrefix: string;
  heroStartChatSuffix: string;
  heroRandom: string;
  heroCreate: string;
  searchPlaceholder: string;
  filterAllGenders: string;
  filterFemale: string;
  filterMale: string;
  filterNeutral: string;
  totalCharsPrefix: string;
  totalCharsUnit: string;
  matchedPrefix: string;
  loadMorePrefix: string;
  loadMoreSuffix: string;
  showAllPrefix: string;
  aboutBadge: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutAction: string;
  footerTagline: string;
  footerStorageLocal: string;
  footerStorageCloud: string;
  footerIntroButton: string;
  backToDiscover: string;
  restartChat: string;
  sendMessage: string;
  languageLabel: string;
  creatorTitleNew: string;
  creatorTitleEdit: string;
  creatorSubtitle: string;
  aiStudioBadge: string;
  aiStudioTitle: string;
  aiStudioDesc: string;
  aiUploadLabel: string;
  aiUploadHint: string;
  aiPromptLabel: string;
  aiPromptPlaceholder: string;
  aiGenerateBtn: string;
  aiGeneratingBtn: string;
  portraitModeLocal: string;
  portraitModePreset: string;
  storyIdeasBtn: string;
  storyIdeasLoading: string;
  retryLastMessage: string;
  freeAiBtn: string;
};

const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  'zh-Hant': {
    navDiscover: '探索角色',
    navChats: '近期對話',
    navStudio: '我的創作',
    navCreate: '創作角色',
    loginAndSettings: '登入與設定',
    localModeLogin: '本機模式 · 登入',
    loggingIn: '登入中...',
    accountSignedIn: '已登入',
    modeLocalShort: '目前模式：僅存本機（不上傳雲端）',
    modeCloudShort: '目前模式：雲端端對端加密同步',
    menuPreferences: '角色偏好設定',
    menuIntroAndStorage: '平台簡介與本機儲存開關',
    menuSetupVault: '設定聊天加密金鑰',
    menuManageVault: '管理聊天加密金鑰',
    menuUnlockVault: '解鎖加密聊天紀錄',
    menuSignOut: '登出帳號',
    heroEyebrowDefault: '本期精選角色',
    heroEyebrowPersonal: '依你的偏好精選',
    heroHeadlinePrefix: '走進超過 ',
    heroHeadlineSuffix: ' 位原創角色的世界，展開專屬互動物語',
    heroSubtitle:
      '橫跨浪漫戀愛、都市校園、古風仙俠、奇幻冒險與懸疑推理八大題材，自訂角色性別與互動取向偏好，即刻邂逅最契合的 AI 對話夥伴。',
    heroStartChatPrefix: '與',
    heroStartChatSuffix: '開始對話',
    heroRandom: '隨機邂逅',
    heroCreate: '建立自訂角色',
    searchPlaceholder: '搜尋角色名稱、身份或創作者',
    filterAllGenders: '全部性別',
    filterFemale: '女性角色',
    filterMale: '男性角色',
    filterNeutral: '中性／多元',
    totalCharsPrefix: '共 ',
    totalCharsUnit: ' 位角色',
    matchedPrefix: '符合條件 ',
    loadMorePrefix: '載入更多角色（尚餘 ',
    loadMoreSuffix: ' 位）',
    showAllPrefix: '顯示全部 ',
    aboutBadge: '關於 Lumina Tales',
    aboutTitle: '專為故事愛好者打造的原創 AI 角色互動平台',
    aboutSubtitle:
      '支援多題材沉浸對話、上傳本地圖片與 AI 風格創作，並由你全權掌控對話紀錄要雲端端對端加密或僅保存於本機裝置。',
    aboutAction: '查看完整簡介與儲存開關',
    footerTagline: 'Lumina Tales · 全年齡向原創角色互動與故事平台',
    footerStorageLocal: '目前為本機儲存模式 · 所有內容僅保存在此裝置，絕不上傳 Google 帳號',
    footerStorageCloud: '登入後雲端對話皆採 AES-256-GCM 零知識端對端加密保護',
    footerIntroButton: '平台簡介與儲存開關',
    backToDiscover: '返回角色列表',
    restartChat: '重新開始',
    sendMessage: '傳送',
    languageLabel: '選擇介面與對話語言',
    creatorTitleNew: '創作全新角色',
    creatorTitleEdit: '編輯角色：',
    creatorSubtitle:
      '可上傳本地圖片或寫下自我介紹與風格構想，交由 AI 一鍵創作原創角色，並自由選擇公開共享或私人／本機保存。',
    aiStudioBadge: 'AI 風格創作助手',
    aiStudioTitle: '上傳本地圖片或輸入自我介紹，交由 AI 自動創作角色',
    aiStudioDesc:
      'AI 會結合圖片氛圍與你的文字介紹，自動生成角色名稱、世界觀、性格、說話風格與沉浸式開場白。',
    aiUploadLabel: '上傳本地圖片作為風格參考與立繪',
    aiUploadHint: '支援 JPG、PNG、WebP（自動裁切壓縮為 3:4 角色立繪）',
    aiPromptLabel: '自我介紹或風格描述',
    aiPromptPlaceholder:
      '例如：一位在雨夜老書店守護秘密的銀髮溫柔少年，熱愛手沖烏龍茶與古地圖，說話沉穩略帶冷幽默…',
    aiGenerateBtn: 'AI 一鍵創作角色',
    aiGeneratingBtn: 'AI 正在構思角色中...',
    portraitModeLocal: '本地圖片立繪',
    portraitModePreset: '精選風格立繪',
    storyIdeasBtn: '劇情靈感',
    storyIdeasLoading: '整理靈感中...',
    retryLastMessage: '重試上一則',
    freeAiBtn: '免費 AI',
  },
  'zh-Hans': {
    navDiscover: '探索角色',
    navChats: '近期对话',
    navStudio: '我的创作',
    navCreate: '创作角色',
    loginAndSettings: '登录与设置',
    localModeLogin: '本地模式 · 登录',
    loggingIn: '登录中...',
    accountSignedIn: '已登录',
    modeLocalShort: '当前模式：仅存本地（不上传云端）',
    modeCloudShort: '当前模式：云端端到端加密同步',
    menuPreferences: '角色偏好设置',
    menuIntroAndStorage: '平台简介与本地存储开关',
    menuSetupVault: '设置聊天加密密钥',
    menuManageVault: '管理聊天加密密钥',
    menuUnlockVault: '解锁加密聊天记录',
    menuSignOut: '退出账号',
    heroEyebrowDefault: '本期精选角色',
    heroEyebrowPersonal: '依你的偏好精选',
    heroHeadlinePrefix: '走进超过 ',
    heroHeadlineSuffix: ' 位原创角色的世界，开启专属互动物语',
    heroSubtitle:
      '横跨浪漫恋爱、都市校园、古风仙侠、奇幻冒险与悬疑推理八大题材，自定义角色性别与互动取向偏好，即刻邂逅最契合的 AI 对话伙伴。',
    heroStartChatPrefix: '与',
    heroStartChatSuffix: '开始对话',
    heroRandom: '随机邂逅',
    heroCreate: '创建自定义角色',
    searchPlaceholder: '搜索角色名称、身份或创作者',
    filterAllGenders: '全部性别',
    filterFemale: '女性角色',
    filterMale: '男性角色',
    filterNeutral: '中性／多元',
    totalCharsPrefix: '共 ',
    totalCharsUnit: ' 位角色',
    matchedPrefix: '符合条件 ',
    loadMorePrefix: '加载更多角色（剩余 ',
    loadMoreSuffix: ' 位）',
    showAllPrefix: '显示全部 ',
    aboutBadge: '关于 Lumina Tales',
    aboutTitle: '专为故事爱好者打造的原创 AI 角色互动平台',
    aboutSubtitle:
      '支持多题材沉浸对话、上传本地图片与 AI 风格创作，并由你全权掌控对话记录要云端端到端加密或仅保存于本地设备。',
    aboutAction: '查看完整简介与存储开关',
    footerTagline: 'Lumina Tales · 全年龄向原创角色互动与故事平台',
    footerStorageLocal: '当前为本地存储模式 · 所有内容仅保存在此设备，绝不上传 Google 账号',
    footerStorageCloud: '登录后云端对话皆采用 AES-256-GCM 零知识端到端加密保护',
    footerIntroButton: '平台简介与存储开关',
    backToDiscover: '返回角色列表',
    restartChat: '重新开始',
    sendMessage: '发送',
    languageLabel: '选择界面与对话语言',
    creatorTitleNew: '创作全新角色',
    creatorTitleEdit: '编辑角色：',
    creatorSubtitle:
      '可上传本地图片或写下自我介绍与风格构想，交由 AI 一键创作原创角色，并自由选择公开共享或私人／本地保存。',
    aiStudioBadge: 'AI 风格创作助手',
    aiStudioTitle: '上传本地图片或输入自我介绍，交由 AI 自动创作角色',
    aiStudioDesc:
      'AI 会结合图片氛围与你的文字介绍，自动生成角色名称、世界观、性格、说话风格与沉浸式开场白。',
    aiUploadLabel: '上传本地图片作为风格参考与立绘',
    aiUploadHint: '支持 JPG、PNG、WebP（自动裁剪压缩为 3:4 角色立绘）',
    aiPromptLabel: '自我介绍或风格描述',
    aiPromptPlaceholder:
      '例如：一位在雨夜老书店守护秘密的银发温柔少年，热爱手冲乌龙茶与古地图，说话沉稳略带冷幽默…',
    aiGenerateBtn: 'AI 一键创作角色',
    aiGeneratingBtn: 'AI 正在构思角色中...',
    portraitModeLocal: '本地图片立绘',
    portraitModePreset: '精选风格立绘',
    storyIdeasBtn: '剧情灵感',
    storyIdeasLoading: '整理灵感中...',
    retryLastMessage: '重试上一条',
    freeAiBtn: '免费 AI',
  },
  en: {
    navDiscover: 'Explore',
    navChats: 'Chats',
    navStudio: 'My Studio',
    navCreate: 'Create',
    loginAndSettings: 'Sign In & Storage',
    localModeLogin: 'Local · Sign In',
    loggingIn: 'Signing in...',
    accountSignedIn: 'Account',
    modeLocalShort: 'Mode: Local Device Only (No Cloud Upload)',
    modeCloudShort: 'Mode: End-to-End Encrypted Cloud Sync',
    menuPreferences: 'Character Preferences',
    menuIntroAndStorage: 'App Guide & Local Storage',
    menuSetupVault: 'Set Up Chat Encryption Key',
    menuManageVault: 'Manage Encryption Key',
    menuUnlockVault: 'Unlock Encrypted Chats',
    menuSignOut: 'Sign Out',
    heroEyebrowDefault: 'Featured Story Character',
    heroEyebrowPersonal: 'Curated For Your Taste',
    heroHeadlinePrefix: 'Step into ',
    heroHeadlineSuffix: '+ original character worlds and craft your story',
    heroSubtitle:
      'Explore romance, campus, xianxia, fantasy, sci-fi, mystery, history, and slice-of-life stories with personalized matching and real-time AI dialogue.',
    heroStartChatPrefix: 'Chat with ',
    heroStartChatSuffix: '',
    heroRandom: 'Random Match',
    heroCreate: 'Create Character',
    searchPlaceholder: 'Search name, role, or creator',
    filterAllGenders: 'All Genders',
    filterFemale: 'Female',
    filterMale: 'Male',
    filterNeutral: 'Neutral / Diverse',
    totalCharsPrefix: '',
    totalCharsUnit: ' characters',
    matchedPrefix: 'Matching ',
    loadMorePrefix: 'Load more (',
    loadMoreSuffix: ' remaining)',
    showAllPrefix: 'Show all ',
    aboutBadge: 'About Lumina Tales',
    aboutTitle: 'An original AI character & interactive storytelling studio',
    aboutSubtitle:
      'Upload a local image or write your own style intro for AI character creation, with full control over end-to-end encrypted cloud sync or local-only storage.',
    aboutAction: 'App Guide & Storage Switch',
    footerTagline: 'Lumina Tales · All-Ages Original AI Character & Storytelling Platform',
    footerStorageLocal: 'Local-Only Mode · Saved exclusively on this device, never uploaded to Google',
    footerStorageCloud: 'Cloud chats are protected with client-side AES-256-GCM encryption',
    footerIntroButton: 'App Guide & Storage',
    backToDiscover: 'Back to Explore',
    restartChat: 'Restart',
    sendMessage: 'Send',
    languageLabel: 'Select Interface & Chat Language',
    creatorTitleNew: 'Create New Character',
    creatorTitleEdit: 'Edit Character: ',
    creatorSubtitle:
      'Upload a local portrait or describe your character style for AI-assisted creation, then share publicly or save privately on-device.',
    aiStudioBadge: 'AI Style Creator',
    aiStudioTitle: 'Upload a local image or write an intro to generate with AI',
    aiStudioDesc:
      'AI blends your image mood and style prompt to craft a complete character persona, backstory, speaking voice, and immersive opening.',
    aiUploadLabel: 'Upload Local Image for Style & Portrait',
    aiUploadHint: 'Supports JPG, PNG, WebP (auto-cropped to 3:4 portrait)',
    aiPromptLabel: 'Self-Introduction or Style Description',
    aiPromptPlaceholder:
      'e.g. A gentle silver-haired archivist running a rainy-night bookshop who brews oolong tea and speaks with quiet dry wit...',
    aiGenerateBtn: 'Generate with AI',
    aiGeneratingBtn: 'AI is crafting character...',
    portraitModeLocal: 'Local Image',
    portraitModePreset: 'Studio Presets',
    storyIdeasBtn: 'Reply Ideas',
    storyIdeasLoading: 'Thinking...',
    retryLastMessage: 'Retry',
    freeAiBtn: 'Free AI',
  },
  ja: {
    navDiscover: 'キャラクター',
    navChats: 'トーク履歴',
    navStudio: 'マイ作品',
    navCreate: '新規作成',
    loginAndSettings: 'ログイン・保存設定',
    localModeLogin: 'ローカル保存中',
    loggingIn: 'ログイン中...',
    accountSignedIn: 'ログイン済み',
    modeLocalShort: '現在：端末ローカル保存（クラウド未送信）',
    modeCloudShort: '現在：E2EE 暗号化クラウド同期',
    menuPreferences: '好みのキャラクター設定',
    menuIntroAndStorage: 'アプリ紹介・ローカル保存切替',
    menuSetupVault: 'チャット暗号化キーを設定',
    menuManageVault: '暗号化キーを管理',
    menuUnlockVault: '暗号化チャットを解除',
    menuSignOut: 'ログアウト',
    heroEyebrowDefault: '注目のオリジナルキャラ',
    heroEyebrowPersonal: 'あなたへのおすすめ',
    heroHeadlinePrefix: '',
    heroHeadlineSuffix: '名以上のオリジナルキャラクターと物語を紡ぐ',
    heroSubtitle:
      '恋愛・学園・仙侠・ファンタジー・SF・ミステリーなど多彩な世界観。好みの傾向に合わせてAIキャラクターとリアルタイムに会話できます。',
    heroStartChatPrefix: '',
    heroStartChatSuffix: 'と話し始める',
    heroRandom: 'ランダム出会い',
    heroCreate: 'キャラを作成',
    searchPlaceholder: 'キャラクター名・肩書き・作者を検索',
    filterAllGenders: 'すべて',
    filterFemale: '女性キャラ',
    filterMale: '男性キャラ',
    filterNeutral: '中性・多様',
    totalCharsPrefix: '全 ',
    totalCharsUnit: ' 名',
    matchedPrefix: '該当 ',
    loadMorePrefix: 'さらに表示（残り ',
    loadMoreSuffix: ' 名）',
    showAllPrefix: 'すべて表示 ',
    aboutBadge: 'Lumina Tales について',
    aboutTitle: '物語好きのためのオリジナルAIキャラクター対話スタジオ',
    aboutSubtitle:
      'ローカル画像のアップロードや自己紹介からのAI生成に対応。暗号化クラウド同期と端末ローカル保存を自由に切り替えられます。',
    aboutAction: 'アプリ紹介と保存設定',
    footerTagline: 'Lumina Tales · 全年齢向けオリジナルAIキャラクター対話プラットフォーム',
    footerStorageLocal: 'ローカル保存モード · データはこの端末のみに保存され、Googleへ送信されません',
    footerStorageCloud: 'クラウド会話履歴は AES-256-GCM ゼロ知識エンドツーエンド暗号化で保護',
    footerIntroButton: 'アプリ紹介・保存切替',
    backToDiscover: '一覧に戻る',
    restartChat: '最初からやり直す',
    sendMessage: '送信',
    languageLabel: '表示・会話言語を選択',
    creatorTitleNew: '新しいキャラクターを作成',
    creatorTitleEdit: 'キャラクター編集：',
    creatorSubtitle:
      'ローカル画像のアップロードやスタイル紹介からAIがキャラクターを自動生成。公開共有もローカル限定保存も自由です。',
    aiStudioBadge: 'AI スタイル作成アシスタント',
    aiStudioTitle: 'ローカル画像または自己紹介から AI がキャラクターを自動生成',
    aiStudioDesc:
      '画像の雰囲気と入力した設定をもとに、名前・世界観・性格・口調・導入シーンまで一括で仕上げます。',
    aiUploadLabel: 'ローカル画像をアップロード（参考＆立ち絵）',
    aiUploadHint: 'JPG / PNG / WebP 対応（3:4 ポートレートに自動最適化）',
    aiPromptLabel: '自己紹介・スタイル説明',
    aiPromptPlaceholder:
      '例：雨の夜の古書店を守る銀髪の穏やかな青年。烏龍茶を淹れるのが得意で、落ち着いた口調と静かなユーモアがある…',
    aiGenerateBtn: 'AI でキャラクターを自動生成',
    aiGeneratingBtn: 'AI がキャラクターを作成中...',
    portraitModeLocal: 'ローカル画像',
    portraitModePreset: 'プリセット立ち絵',
    storyIdeasBtn: '返信ヒント',
    storyIdeasLoading: '作成中...',
    retryLastMessage: '再試行',
    freeAiBtn: '無料 AI',
  },
  ko: {
    navDiscover: '캐릭터 탐색',
    navChats: '최근 대화',
    navStudio: '내 창작',
    navCreate: '캐릭터 만들기',
    loginAndSettings: '로그인 및 저장 설정',
    localModeLogin: '로컬 모드 · 로그인',
    loggingIn: '로그인 중...',
    accountSignedIn: '로그인됨',
    modeLocalShort: '현재: 기기 로컬 저장 (클라우드 미전송)',
    modeCloudShort: '현재: 종단간 암호화 클라우드 동기화',
    menuPreferences: '캐릭터 취향 설정',
    menuIntroAndStorage: '앱 소개 및 로컬 저장 스위치',
    menuSetupVault: '채팅 암호화 키 설정',
    menuManageVault: '암호화 키 관리',
    menuUnlockVault: '암호화 대화 잠금 해제',
    menuSignOut: '로그아웃',
    heroEyebrowDefault: '추천 오리지널 캐릭터',
    heroEyebrowPersonal: '취향 맞춤 추천',
    heroHeadlinePrefix: '',
    heroHeadlineSuffix: '명 이상의 오리지널 캐릭터와 나만의 이야기를 시작하세요',
    heroSubtitle:
      '로맨스, 캠퍼스, 선협, 판타지, SF, 미스터리 등 8가지 세계관. 선호하는 캐릭터 성별과 관계 취향에 맞춰 AI와 몰입형 대화를 즐길 수 있습니다.',
    heroStartChatPrefix: '',
    heroStartChatSuffix: '와 대화 시작',
    heroRandom: '랜덤 만남',
    heroCreate: '캐릭터 창작',
    searchPlaceholder: '캐릭터 이름, 역할 또는 창작자 검색',
    filterAllGenders: '전체 성별',
    filterFemale: '여성 캐릭터',
    filterMale: '남성 캐릭터',
    filterNeutral: '중성 / 다양성',
    totalCharsPrefix: '총 ',
    totalCharsUnit: '명',
    matchedPrefix: '검색 결과 ',
    loadMorePrefix: '더 보기 (',
    loadMoreSuffix: '명 남음)',
    showAllPrefix: '전체 보기 ',
    aboutBadge: 'Lumina Tales 소개',
    aboutTitle: '스토리 애호가를 위한 오리지널 AI 캐릭터 인터랙티브 플랫폼',
    aboutSubtitle:
      '로컬 이미지 업로드와 자기소개 기반 AI 창작을 지원하며, 종단간 암호화 클라우드 동기화 또는 기기 로컬 저장을 직접 선택할 수 있습니다.',
    aboutAction: '앱 소개 및 저장 설정',
    footerTagline: 'Lumina Tales · 전체 이용가 오리지널 AI 캐릭터 스토리 플랫폼',
    footerStorageLocal: '로컬 저장 모드 · 모든 데이터는 이 기기에만 저장되며 Google 계정에 업로드되지 않습니다',
    footerStorageCloud: '클라우드 대화는 클라이언트 측 AES-256-GCM 종단간 암호화로 보호됩니다',
    footerIntroButton: '앱 소개 및 저장 스위치',
    backToDiscover: '목록으로 돌아가기',
    restartChat: '대화 초기화',
    sendMessage: '전송',
    languageLabel: '인터페이스 및 대화 언어 선택',
    creatorTitleNew: '새 캐릭터 창작',
    creatorTitleEdit: '캐릭터 편집: ',
    creatorSubtitle:
      '로컬 이미지를 올리거나 스타일 소개를 작성하면 AI가 캐릭터 설정을 자동 생성합니다. 공개 공유 또는 기기 로컬 보관을 선택하세요.',
    aiStudioBadge: 'AI 스타일 창작 도우미',
    aiStudioTitle: '로컬 이미지 또는 자기소개로 AI 캐릭터 자동 생성',
    aiStudioDesc:
      '이미지의 분위기와 텍스트 설명을 결합해 이름, 세계관, 성격, 말투, 첫 인사말까지 한 번에 완성합니다.',
    aiUploadLabel: '로컬 이미지 업로드 (스타일 참고 및 프로필)',
    aiUploadHint: 'JPG, PNG, WebP 지원 (3:4 포트레이트 자동 최적화)',
    aiPromptLabel: '자기소개 또는 스타일 설명',
    aiPromptPlaceholder:
      '예: 비 오는 밤 오래된 서점을 지키는 은발의 다정한 청년. 우롱차를 좋아하며 차분하고 은근한 유머 감각이 있다…',
    aiGenerateBtn: 'AI로 캐릭터 자동 생성',
    aiGeneratingBtn: 'AI가 캐릭터를 구상 중...',
    portraitModeLocal: '로컬 이미지',
    portraitModePreset: '스튜디오 프리셋',
    storyIdeasBtn: '답장 아이디어',
    storyIdeasLoading: '생성 중...',
    retryLastMessage: '다시 시도',
    freeAiBtn: '무료 AI',
  },
};

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (
      saved === 'zh-Hant' ||
      saved === 'zh-Hans' ||
      saved === 'en' ||
      saved === 'ja' ||
      saved === 'ko'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'zh-Hant';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(readInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: TRANSLATIONS[language],
    }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
