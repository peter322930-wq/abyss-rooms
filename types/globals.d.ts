// 由其他 <script> 載入、在 game.js 閉包外面的全域資料（data.js、gen.js、net.js 等）
// 之後可以逐步把 any 換成真正的型別，讓 TypeScript 檢查數值表的欄位名稱
declare const DATA: any;
declare const GEN: any;
declare const AbyssNet: any;
