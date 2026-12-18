// 由其他 <script> 載入、在 game.js 閉包外面的全域資料（data.js、gen.js、net.js 等）
// 之後可以逐步把 any 換成真正的型別，讓 TypeScript 檢查數值表的欄位名稱
declare const DATA: any;
declare const GEN: any;
declare const ABYSS_MODW: any;   // 12-04 data.js：積木模組自訂武器的數值
declare const AbyssNet: any;
// 12-01 中英切換（i18n.js、lang/en.js）
interface Window { webkitAudioContext?: typeof AudioContext; __abyss?: object; ABYSS_LOADEN?: () => void; ABYSS_LANG?: string; ABYSS_EN?: Record<string, string>; ABYSS_JA?: Record<string, string>; ABYSS_LOADJA?: any; ABYSS_L?: any; ABYSS_TR?: any; ABYSS_SETLANG?: any; ABYSS_LORE?: any; ABYSS_LORE2?: any; ABYSS_ACH?: any; ABYSS_SKINS?: any; MoonSkins?: any; }
