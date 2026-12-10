# 大眾投票表決系統

公共議題投票與討論平台 — 獨立執行版本(React + TypeScript + Vite + Firebase)。

## 功能

- 匿名/訪客登入,記住上次登入的個人資料(匿名/年齡/職業/地區)
- 發起投票:開放或僅成員可見,最多 5 個自訂項目,每項可投同意/反對
  - 右上角可用 Google 帳號登入/登出;發起投票、社區組織限 Google 登入才能操作
  - 票決項目達 2~5 個時,規則自動改為單選制(選一項即完成投票,不再區分同意/反對);僅 1 個項目時維持同意/反對投票
  - 僅成員可見的投票可額外勾選「需實名或代碼」:投票時需填寫實名或代碼,投票結束後發起人/管理員可在進行中議題列表匯出含實名的 Excel 投票結果(統計分頁+明細分頁)
  - 議題旁可檢舉(限 Google 登入者),累積超過10人檢舉由系統管理員審核撤除
  - 發起超過10日,參與人數(投票+留言)未達30人,系統自動撤除;發起人可隨時提前撤除
- 社區組織:依縣市/區建立或加入,組織討論區(議題最長保留一個月自動刪除)
  - 可依組織名稱搜尋;建立組織時名稱不可與現有組織完全重複
  - 建立組織時可選擇「開放」(任何人直接加入)或「需申請」(建立者審核通過才能加入,未核准前無法進入該組織內容)
  - 討論串發起人為該討論的版主,可撤除自己的討論、刪除他人留言
- 七嘴八舌:民生/教育/消費/政治/其它議題討論,依熱度排序,回覆可按讚/倒讚;議題本身現也支援同意/反對投票(保留匿名參與,投票/檢舉需 Google 登入)
- 系統設置:個人資訊變更、管理員權限管理、組織管理員推派、檢舉案件審核、版規設定
- 每次發起議題(投票/七嘴八舌/組織討論)前,必須閱讀並同意版規才能送出;不同意仍可投票或留言。版規內容可由系統管理員在系統設置修改儲存,內建預設版規三條
- 技鋒星球(導覽列七嘴八舌旁):技鋒系列App(點名稱展開說明與最多5張附圖)、贊助支持(匯款資訊+填寫贊助資料+我的紀錄,管理員可確認並匯出 Excel)、意見回饋(相同問題 +1 累計,管理員可匯出 Excel)。僅 timmytseng@gmail.com 可編輯 App 介紹與匯款資訊
- 投票趨勢即時看板:投完票後才能查看,可切換依年齡/性別/地區/職業,以同意/反對兩張併排圓餅圖呈現投票意向分布(發起投票與七嘴八舌皆適用)
- 進行中的投票/七嘴八舌議題,卡片右下角有「分享」按鈕:手機/支援的瀏覽器會直接叫出系統分享選單(可選 Gmail、LINE、Teams 等已安裝的應用程式);不支援的環境則顯示 QR 碼與可複製連結,掃描或開啟連結會直接跳到該議題頁面

## 技術棧

- React 18 + TypeScript
- Vite(建置工具)
- Firebase Firestore(資料儲存)+ Firebase Authentication(匿名登入)

## 本機開發

```bash
npm install
npm run dev
```

## 設定 Firebase

在開始之前,請先完成 Firebase 專案設定(詳見下方「Firebase 設定步驟」),
然後把 `src/firebase.ts` 裡的 `firebaseConfig` 換成您自己的專案金鑰。

## 部署到 GitHub Pages

1. 把 `vite.config.ts` 裡的 `base` 改成您的 repo 名稱,例如:
   ```ts
   base: '/your-repo-name/',
   ```
2. 推送到 GitHub 的 `main` 分支,`.github/workflows/deploy.yml` 會自動建置並部署
3. 到 repo 的 Settings > Pages,將 Source 設為 "GitHub Actions"

或手動部署:
```bash
npm run deploy
```

## Firebase 設定步驟

### 1. 建立 Firebase 專案
1. 前往 https://console.firebase.google.com
2. 點擊「新增專案」,輸入專案名稱(例如 `public-voting-system`)
3. 不需要啟用 Google Analytics(可跳過)
4. 建立完成後進入專案主控台

### 2. 啟用 Firestore Database
1. 左側選單選擇「Firestore Database」
2. 點擊「建立資料庫」
3. 選擇地區(建議選擇離用戶最近的,如 `asia-east1` 台灣)
4. 安全規則先選擇「測試模式」(之後再依下方規則調整)

### 3. 啟用 Authentication(匿名登入)
1. 左側選單選擇「Authentication」
2. 點擊「開始使用」
3. 在「Sign-in method」頁籤,啟用「匿名」(Anonymous)

### 4. 取得 Web App 設定金鑰
1. 點擊專案設定(齒輪圖示) > 「專案設定」
2. 往下滑到「您的應用程式」,點擊 Web 圖示(</>）新增應用程式
3. 輸入應用程式名稱,完成後會顯示 `firebaseConfig` 物件
4. 複製這組設定,貼到 `src/firebase.ts` 取代範本中的 `YOUR_API_KEY` 等欄位

### 5. 設定 Firestore 安全規則(正式上線前必做)
到 Firestore Database > 規則,貼上以下規則(允許任何已登入的使用者,包含匿名登入,讀寫資料):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

這組規則代表:只要是有效的 Firebase 使用者(含匿名登入)都能讀寫全部資料。
這對公開投票平台是合理的起點,但注意這代表任何人都能竄改任何資料。
若要加強管理員權限控管,需要搭配 Firebase Custom Claims,之後可以再討論進階規則設計。

## 專案結構

```
src/
├── firebase.ts          # Firebase 初始化與匿名登入
├── storage.ts            # 資料存取層(Firestore CRUD)
├── types.ts               # 共用型別定義
├── App.tsx                # 主程式殼與路由邏輯
├── LoginScreen.tsx         # 登入/個人資料
├── NavBar.tsx               # 導覽列
├── HomeScreen.tsx            # 主頁
├── CreateVoteScreen.tsx        # 發起投票
├── VoteListScreen.tsx           # 投票列表(進行中/已結束)
├── VoteDetailScreen.tsx          # 投票詳情頁
├── OrganizationScreen.tsx         # 社區組織列表
├── OrgDetailScreen.tsx             # 組織詳情與討論區列表
├── OrgThreadDetail.tsx              # 組織討論詳情
├── ChatterListScreen.tsx             # 七嘴八舌分類與列表
├── ChatterDetailScreen.tsx            # 七嘴八舌議題詳情
├── ChatterReplyList.tsx                # 回覆列表元件
├── AdminScreen.tsx                      # 系統設置
└── PersonalInfoTab.tsx                   # 個人資訊設定分頁
```

## 設定超級管理員

由於採匿名登入,無法透過 Email 辨識管理員身份。請依照以下步驟手動指定:

1. 讓目標使用者先登入一次系統(建立個人資料)
2. 在系統設置畫面,目前個人資料頁會顯示使用者的匿名 ID(格式如 `u_xxxxxxxx`)
   — 若畫面沒有顯示,可以到瀏覽器開發者工具的 Console 輸入
   `localStorage.getItem('voting-app-user-id')` 取得
3. 到 Firebase Console > Firestore Database,找到 `user-profile` collection
4. 找到該使用者的文件(文件 ID 就是上面取得的 userId)
5. 編輯該文件,將 `isAdmin` 欄位設為 `true`(布林值,不是字串)
6. 該使用者重新整理頁面後即可看到系統設置裡的「權限管理」與「組織管理員推派」分頁


## 編譯 Android APK(用 GitHub Actions,不需安裝 Android Studio)

這個專案已經設定好 `.github/workflows/build-apk.yml`,推送到 `main` 分支會自動：
1. 建置網頁版(供手機 App 使用的相對路徑版本)
2. 自動產生 Android 原生專案外殼(Capacitor)
3. 編譯出 Android APK(debug 版,可直接安裝測試)

### 如何下載編譯好的 APK

1. 推送程式碼到 GitHub 的 `main` 分支後,到 repo 的 **Actions** 頁籤
2. 找到名稱為「**Build Android APK**」的 workflow run
3. 等待約 5-10 分鐘(第一次執行較久,因為要下載 Android SDK 等工具)
4. 執行成功後(綠色勾勾),點擊進入該次 run
5. 往下滑到「**Artifacts**」區塊,會看到一個叫 `app-debug-apk` 的項目
6. 點擊下載,解壓縮後就是 `app-debug.apk` 檔案

### 如何安裝到手機

1. 把下載的 `app-debug.apk` 傳到您的 Android 手機（可用 Google Drive、Email、USB 傳輸等方式）
2. 在手機上點擊這個 APK 檔案
3. 第一次安裝時,Android 會詢問是否允許「安裝不明來源的應用程式」—— 允許即可（這是正常流程，因為這個 APK 沒有上架 Google Play）
4. 安裝完成後,桌面上會出現「大眾投票表決系統」圖示，點擊開啟即可使用

### 重要提醒

- 這是 **debug 版** APK，適合測試使用。如果未來要正式發佈到 Google Play 上架，需要額外簽署正式金鑰（release keystore），屆時我可以再協助設定。
- 每次您修改程式碼並推送到 `main` 分支，都會自動重新編譯出新的 APK，不需要手動操作。
- 第一次執行 workflow 時，它會自動幫您產生 `android/` 資料夾（原生專案骨架）並提交保留在 repo 中，之後的編譯會更快。


## App 圖示

App 圖示來源圖檔放在 `resources/` 資料夾:
- `icon-only.png`:原始圖示(1024x1024,傳統 legacy icon 用)
- `icon-foreground.png`:內容已縮小置中(約 72% 比例),避免 Android 8+ 的自適應圖示(adaptive icon)套用圓形/方形遮罩時裁切到邊緣內容
- `icon-background.png`:純色背景層,顏色取樣自原圖的深色底板

APK 編譯流程(`build-apk.yml`)會在每次建置時,用 `@capacitor/assets` 工具自動從這三個檔案產生 Android 所有解析度(mdpi 到 xxxhdpi)的圖示,不需要手動產生或放入 `android/` 目錄(該目錄每次建置都會重新產生,放進去也會被清掉)。

若要更換圖示,直接替換 `resources/` 裡的這三個檔案即可,下次建置會自動套用新圖示。

## 啟用 Google 登入(發起投票 / 社區組織限制使用)

為避免匿名灌水或多重分身,「發起投票」(含投票表決)與「社區組織」(建立/加入組織、
發起討論、回覆)兩個模組,要求使用者先以 Google 帳號登入。「七嘴八舌」維持原本匿名即可
參與,不受影響。使用者登入 Google 後，系統仍只顯示其自訂的匿名顯示名稱，其他使用者看不到
Google 帳號或 Email；背後則用 Google 帳號的唯一 ID 綁定身份，防止同一人用不同瀏覽器/裝置
開多個分身。

### 設定步驟

1. 到 [Firebase Console](https://console.firebase.google.com) 開啟您的專案
2. 左側選單找到「**Authentication**」，進入「**Sign-in method**」頁籤
3. 找到「**Google**」這個登入方式，點擊啟用
4. 填入「專案的公開名稱」（顯示在 Google 登入彈出視窗上，例如「大眾投票表決系統」）
5. 選擇一個「專案支援電子郵件」（您自己的 Email 即可）
6. 點擊「儲存」

### 授權網域設定（重要）

Google 登入需要您的網站網域被加入 Firebase 的授權清單：

1. 同樣在 Authentication 頁面，點擊「**Settings**」頁籤
2. 找到「**Authorized domains**」（已授權的網域）
3. 確認您的 GitHub Pages 網域已經在清單中，例如 `timmytseng-art.github.io`
   （Firebase 通常會自動把 `localhost` 和您第一次設定時的網域加入；如果網站網域不在清單中，
   請點擊「新增網域」手動加入）

完成以上設定後，使用者點擊「發起投票」或「社區組織」時，會先看到 Google 登入提示畫面，
登入成功後才能繼續操作。


## 權限管理(停權機制)

系統設置 > 權限管理,管理員可以：

- 限制違規使用者，期限可選 **1 / 2 / 3 個月**，到期後系統自動解除限制
- 限制期間內，使用者**無法**：留言/回覆（含七嘴八舌、組織討論）、發起投票、建立或加入組織
- 限制期間內，使用者**仍可**：對已發起的投票進行表決、瀏覽所有內容
- 管理員可隨時手動「解鎖」，提前解除限制
- 組織管理員推派功能維持不變，管理員可在「組織管理員推派」分頁，為任一組織指定成員擔任管理員

限制狀態與到期日會顯示在使用者自己的頂部導覽列（僅自己看得到）。

## 廣告位（Google AdSense）

每個主要頁面底部都已預留 `<AdSlot>` 廣告位元件（`src/AdSlot.tsx`），目前顯示的是淡灰色虛線框佔位，
不會顯示真正的廣告。要串接 Google AdSense：

1. 申請並通過 [Google AdSense](https://www.google.com/adsense) 審核，取得發布商 ID（`ca-pub-XXXXXXXXXXXXXXXX`）
2. 打開 `index.html`，取消註解其中的 `<script>` 標籤，填入您的發布商 ID
3. 打開 `src/AdSlot.tsx`，依照檔案內的 TODO 註解，把佔位內容換成真正的 `<ins className="adsbygoogle">` 廣告單元程式碼
4. 重新建置並部署

## 公司資訊

主頁底部已顯示：

- 技鋒資訊
- 服務信箱：timmytseng@gmail.com

如需修改，編輯 `src/CompanyFooter.tsx` 即可。


## 系統管理員(超級管理員)設定

使用 **timmytseng@gmail.com** 這個 Google 帳號登入時（在「發起投票」或「社區組織」任一處
觸發 Google 登入），系統會自動賦予該帳號**完整的系統管理員權限**（`isAdmin = true`），
不需要再手動到 Firebase Console 修改資料。

### 權限範圍區分

| 角色 | 權限範圍 |
|---|---|
| **一般組織管理員**（由系統管理員在「組織管理員推派」指定） | 只能管理/維持秩序於自己被指派的那個組織討論區（刪除該組織內違規內容） |
| **系統管理員**（timmytseng@gmail.com） | 所有組織、系統設置中的「權限管理」（限制/解鎖使用者）與「組織管理員推派」皆可操作，不受限制 |

如果未來需要更換或新增系統管理員帳號，請直接修改 `src/App.tsx` 裡的 `SUPER_ADMIN_EMAIL`
常數值，改成新的 Email 後重新建置部署即可。


## 手機瀏覽器 Google 登入修正

早期版本使用彈出視窗（`signInWithPopup`）方式登入 Google，在部分手機瀏覽器（尤其啟用了追蹤
保護或儲存空間分區的環境）會出現：

> Unable to process request due to missing initial state...

現已改用**整頁跳轉**（`signInWithRedirect`）方式登入，這是 Firebase 官方建議在行動裝置瀏覽器
上使用的做法，穩定性更好。原理：點擊「使用 Google 帳號登入」後，瀏覽器會整頁跳轉到 Google
登入畫面，登入完成後再跳轉回您的網站並自動完成綁定，不再依賴彈出視窗或跨視窗訊息傳遞。

### 重要：授權網域設定

整頁跳轉登入需要 Firebase 的授權網域清單正確設定，否則跳轉回來後可能出現網域不符的錯誤：

1. 到 [Firebase Console](https://console.firebase.google.com) > Authentication > Settings > Authorized domains
2. 確認您的 GitHub Pages 網域（例如 `timmytseng-art.github.io`）已經在清單中
3. 如果是自訂網域，也要加入


## APK（手機 App）內的 Google 登入限制

Google 基於安全考量，會**拒絕**從大部分「App 內嵌瀏覽器環境」（包含 Capacitor 打包的
WebView）發出的登入請求，不論是彈出視窗還是整頁跳轉都無法在 App 內完成 —— 這是 Google 官方
的平台限制，不是本專案程式碼可以繞過的問題。

### 解決方式

App 內偵測到自己執行在原生環境時，「發起投票」與「社區組織」的 Google 登入畫面會改為顯示
「用系統瀏覽器開啟網頁版」按鈕，點擊後透過 `@capacitor/browser` 開啟手機內建瀏覽器
（Chrome 等），導向網頁版網址完成登入與操作。因為網頁版與 App 使用同一個 Firebase 專案、
同一份 Firestore 資料庫，登入或建立的投票、組織、討論都會立即同步，App 內重新進入該畫面
即可看到最新資料 —— 唯一差異是「登入與發起」這個動作，在 App 裡會先跳到系統瀏覽器完成。

### 如果網頁版網址有變動

打開 `src/platform.ts`，修改 `WEB_APP_URL` 常數為您實際部署的網址，重新建置 APK 即可。

七嘴八舌（匿名瀏覽/發言）因為不需要 Google 登入，在 APK 內可以直接正常使用，不受此限制影響。


## 連結路徑與附圖功能

| 模組 | 連結路徑 | 附圖 |
|---|---|---|
| 發起投票 | ✓ | ✓(限 1 張) |
| 社區組織（發起討論） | ✓ | ✓(限 1 張) |
| 七嘴八舌 | ✓ | ✗(不支援) |

- **連結路徑**：純文字 URL，顯示在詳情頁為可點擊的超連結，會在新分頁開啟
- **附圖**：上傳後系統自動壓縮（最長邊壓縮至 800px、JPEG 品質 70%），直接以 Base64
  字串存入 Firestore 文件中（不需要額外設定 Firebase Storage）。詳情頁點擊縮圖可全螢幕
  預覽原圖
- 圖片壓縮在使用者的瀏覽器端完成（上傳前），不會把原始大圖傳到伺服器

### 技術細節

- 壓縮邏輯：`src/imageUtils.ts`
- 共用表單元件：`src/AttachmentFields.tsx`（含圖片的 `AttachmentFields`，僅連結的
  `LinkOnlyField`）
- 全圖預覽元件：`src/ImageLightbox.tsx`
- 連結顯示元件：`src/LinkDisplay.tsx`

如果未來圖片容量需求更大，或想改用正規的檔案儲存服務，可以改接 Firebase Storage —
屆時告知我可以協助調整。


## APK 內直接使用 Google 帳號登入(原生登入設定)

為了讓 App 內能直接呼叫手機系統的 Google 帳號選擇器完成登入（不需要跳到系統瀏覽器），
需要額外設定一次。請依序完成：

### 步驟 0：固定除錯簽署金鑰（第一次設定，非常重要，只做一次）

**重要背景**：GitHub Actions 每次執行都是全新的虛擬環境，不會保留上次編譯留下的任何檔案。
如果不特別處理，Android 的「除錯簽署金鑰」（debug keystore）會在**每次編譯時被重新隨機產生**，
這代表 SHA-1/SHA-256 指紋每次都不一樣 —— 如果照這樣直接去 Firebase 登記一組指紋，下次重新
編譯後指紋就變了，Google 登入會突然失效。

所以第一次設定時，必須把這次編譯用到的金鑰「固定」下來，之後每次編譯都重複使用同一組：

1. 推送程式碼到 GitHub 後，到 **Actions > Build Android APK**，手動點擊「Run workflow」
   觸發第一次編譯（或直接等待 push 自動觸發）
2. 編譯完成後，點進這次執行紀錄，展開「**Print base64-encoded debug keystore (for one-time
   secret setup)**」這個步驟
3. 複製輸出的一長串文字（這是金鑰檔案轉成的 base64 編碼文字，一行很長的亂碼字串）
4. 到 GitHub repo 的 **Settings > Secrets and variables > Actions**
5. 點擊「New repository secret」
6. **Name** 填入：`DEBUG_KEYSTORE_BASE64`
7. **Secret** 貼上剛剛複製的那串 base64 文字
8. 點擊「Add secret」儲存

完成後，**重新觸發一次編譯**（這次開始，CI 會自動還原您儲存的金鑰，不再隨機產生新的）。
之後不管重新編譯多少次，SHA-1/SHA-256 都會保持不變,此步驟就不需要再做第二次。

### 步驟 1：取得 Debug 簽署金鑰的 SHA-1 與 SHA-256 指紋

1. 完成上面「步驟 0」、並確認已重新觸發編譯後，點進最新一次的執行紀錄
2. 展開「**Print debug keystore SHA-1 and SHA-256 fingerprints**」這個步驟
3. 在輸出內容裡會看到兩行，分別複製起來：
   ```
   SHA1: XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX
   SHA256: XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX
   ```
   （冒號分隔的十六進位數字，SHA-256 比 SHA-1 長很多）

> 做完步驟 0 之後，這組指紋就固定不變了 —— 除非您之後切換成正式上架用的 release
> keystore，才需要重新取得並在 Firebase 補登一組新指紋。

### 步驟 2：在 Firebase Console 新增 Android 應用程式

1. 到 [Firebase Console](https://console.firebase.google.com) 開啟您的專案
2. 點擊左上角齒輪 > 專案設定 > 往下滑到「您的應用程式」
3. 點擊新增應用程式，選擇 **Android** 圖示
4. **套件名稱**填入：`com.publicvoting.app`（必須跟 `capacitor.config.ts` 裡的 `appId` 完全一致，
   注意是用英文句點分隔的格式，不能用連字號）
5. **應用程式暱稱**可自訂，例如「大眾投票表決系統 App」
6. **偵錯簽署憑證 SHA-1**：貼上步驟 1 取得的 SHA-1 指紋
7. 點擊「註冊應用程式」
8. 下一步會提供 **`google-services.json`** 檔案下載連結，點擊下載
9. 之後若畫面要求額外新增 **SHA-256**：到「專案設定」裡該 Android 應用程式的卡片，點擊
   「新增指紋」，貼上步驟 1 取得的 SHA-256 即可（不需要重新建立一個新的應用程式項目）

### 步驟 3：把 google-services.json 存成 GitHub Secret

因為這個檔案含有您的 Firebase 專案識別資訊，不直接存進程式碼公開倉庫，改用 GitHub 的
加密密鑰功能保存：

1. 用文字編輯器打開下載的 `google-services.json`，全選複製裡面的完整內容
2. 到 GitHub repo 頁面 > Settings > Secrets and variables > Actions
3. 點擊「New repository secret」
4. **Name** 填入：`GOOGLE_SERVICES_JSON`（必須完全這樣打,大小寫一致）
5. **Secret** 欄位貼上完整的 JSON 檔案內容
6. 點擊「Add secret」

### 步驟 4：啟用 Google 登入方式（如果尚未啟用）

到 Firebase Console > Authentication > Sign-in method，確認「Google」已經啟用（之前設定
網頁版登入時應該已經做過這一步）。

### 步驟 5：重新觸發 APK 編譯

到 GitHub repo 的 Actions 頁籤，手動重新執行「Build Android APK」這個 workflow（或推送
任意小改動觸發）。這次編譯會自動：
- 把 Secret 裡的 `google-services.json` 內容還原寫入專案
- 加上 Google Services 的 Gradle 外掛設定
- 編譯出支援原生 Google 登入的新版 APK

### 完成後

下載新版 APK 安裝，開啟「發起投票」或「社區組織」，點擊「使用 Google 帳號登入」，應該會
直接彈出手機系統的帳號選擇畫面，不再跳轉瀏覽器。

### 疑難排解

- 如果登入時顯示「ApiException: 10」或類似錯誤，通常是 SHA-1 指紋填寫錯誤或套件名稱不符，
  請重新確認步驟 2 的設定
- 如果您未來更換簽署金鑰（例如正式上架 Google Play 用的 release keystore），需要額外
  取得新金鑰的 SHA-1，並在 Firebase Console 的同一個 Android 應用程式下「新增指紋」
  （不需要建立新的應用程式項目）
