# photosheet 交接紀錄

## 2026-12-24 本機 Git 發布與批次移除

基準 46875d3（PR #67 已上線）。56d6d3 新增 [本機確認發布](adr/0032-local-git.md) 及早於指定成果日移除。node --test tests/dispatch*.cjs 通過 13 項，包含暫存隔離、單一提交、本機裸庫競爭推送。node tools/build-field.cjs --check 通過。tests/dispatch_tools_qa.py 以隔離 Edge、模擬剪貼簿驗證兩種預覽、重建、過期拒絕與 ZIP。實際 12/18 範例只試算，無公開資料修改。未用實際剪貼簿推送，未做手機實測。

## 2026-12-24 派工與快速發布

從 b0cbfb0 開始。0d2e1c1 已發布兩案，Pages 回讀 worker-1、worker-2、vendor-1、vendor-2 與提交一致（11、8、13、6 筆）。未修改另外兩個入口或原草稿。

2e3f990 新增 [快速發布](adr/0031-quick-add.md)。node --test tests/dispatch*.cjs 通過 12 項，node tools/build-field.cjs --check 通過。tests/dispatch_tools_qa.py 在本機隔離 Edge 合成環境通過，包含 ZIP 內容、舊欄位保留、日期篩選、版本變動攔截及原進階流程。曾因測試共用同一物件誤改人員版本觸發攔截，已隔離測試資料並重跑通過。未做手機實機測試。介面待合併上線。

## 2026-12-18 人員相機與相簿

開工時工作樹乾淨，fetch 後確認 PR #65 已合併，以 origin/main 51f9d19 建立 codex/field-task-switch。程式與測試提交 a0bf524。操作見 [ADR-0030](adr/0030-field-task-switch.md)。純靜態，未修改公開 data、私人檔案、外部編排器及 Hub。

執行 node tools/build-field.cjs --check 與 package.json 所列 node --test，30 項通過。暫時以 127.0.0.1 提供靜態檔，設 PHOTOSHEET_TEST_URL、PHOTOSHEET_CHROMIUM、PYTHONUTF8，Edge 無頭模式執行 tests 下 field_task_switch_qa.py、full_width_camera_qa.py、camera_optics_qa.py、bulk_photos_qa.py、field_photo_flow_qa.py 全通過。新測試含同案地號反序、跨日與部分地籍排除、GPS 失敗鎖定、同串流、即時數量、取消與第二筆失敗回滾、舊分頁保護、照片雜湊與 GPS 保留、ZIP 歸屬、重載。初測 600×320 橫向控制間距僅 62px，工種與標題並排後為 116px。鏡頭測試在 Windows 明確模擬無原生分享以測下載。合成測試證據存本機，手機實拍、Safari 與 LINE 未驗。

## 2026-12-18 靜態前端三階段更新

工作目錄原為乾淨 main c75b519。git fetch origin main 後快轉至 cb51bc7，保留四份上游派工異動。分支 codex/static-dispatch-refresh，程式及測試提交 c3823e7。未修改 data、私人檔案、外部編排器或 Hub。決策與操作見 [ADR-0029](adr/0029-static-dispatch.md)。

- 執行 `node tools/build-field.cjs --check` 及 package.json 所列 `node --test` 七個檔案，28 項通過。以 Node 直接執行，環境沒有 npm。
- 設 PHOTOSHEET_CHROMIUM 為 Edge，PYTHONUTF8=1，127.0.0.1 暫時提供本機靜態頁，各測試 URL 環境變數指向該頁。以 Playwright 執行 tests 下的 dispatch_tools_qa、admin_compact_qa、admin_scope_completion_qa、admin_history_qa、auto_dispatch_qa、parcel_add_qa、land_areas_qa、manual_delete_qa、vendor_manual_qa、code_kml_qa、bulk_photos_qa、field_photo_flow_qa 等 Python 腳本，及 Node 的 document-task-import-browser.test.cjs、photo-export-metadata-browser.test.cjs 通過。
- 測試過程曾遇到本機測試 HTTP 執行緒退出、同時開頁逾時、預設 Chromium 不存在。測試主機結束前先 shutdown、提高佇列並改用 Edge 後重跑通過。派工讀取和 Pages 核對使用模擬檔案。未執行依賴私人來源的完整驗收、手機 Safari、LINE 或 CW015 實際重匯。公開發布前請核對新欄位與資料範圍。此版不需後端，沒有將私人備份或照片加入 Git。

## 照片 ZIP v2：任務快照、成果日期與轉正（2026-12-15）

現場照片 ZIP 清單升為 schemaVersion=2，逐張提供拍攝 taskSnapshot 的地段地號與成果指定日期 resultDate（白板／日期水印），保留原 taskId、photoId。無快照舊照片才回退目前任務並標 taskSource=current-task。直式匯出 JPEG 副本左轉90°讓左長邊水印轉為下方；橫式維持原 bytes。本機 Blob 不改寫，imageTransform.sourceSha256 記來源、sha256 驗匯出檔，保持完整比例／尺寸、不裁切。單張分享行為不變。

CW015 本機 1.16.0 已接 v1/v2：v2 核對原任務ID、工種、成果日期與完整地籍後歸案，只執行 GPS OCR；缺任務或地籍／日期不符留待核對，人工鎖定保留，GPS 不重新選案。必須從「加入照片／ZIP」直接匯入，散落 JPG 或舊 ZIP 不會憑空取得新欄位；舊版編排器需更新。契約及決策見 [ADR-0028](adr/0028-photo-export-task-metadata.md)。

基準：開工 main 乾淨，fetch 後由101551d快轉至 origin/main 1d2e129（1151214更新），保留最新公開派工資料，在 codex/photo-zip-task-metadata 實作。六現場頁資源版號更新 field-photo-metadata-v2-20261215；未改公開data、原照片、KML/XML或私人備份。使用者本次授權串接兩工具；CW015 程式僅留本機，未納入 Photosheet Git。

實測：Photosheet 契約單元、新 JPEG 像素／Image備援瀏覽器、bulk_photos_qa.py 與 field_photo_flow_qa.py 全部通過，pageerror=0；CW015 實際消費 producer 合成ZIP、零白板／GPS-only、原ID／日期／多地號、錯日期／地籍與缺metadata、人工鎖定、快取／完整備份往返及舊v1匯入通過；本機真OCR由轉正JPEG讀出GPS 22.6/120.5，白板呼叫0、外部請求0。首輪跨工具測試因合成備份state.id錯設test被契約拒絕，改為manager後通過，未放寬產品檢查。手機Safari／LINE實機未驗。提交／合併／部署狀態以後續git與Pages紀錄為準。


## 現場照片恢復工種／序號檔名（2026-12-14，本機實作）

- 使用者提供實際照片ZIP並要求改回可辨識名稱。開工工作目錄乾淨；fetch後origin/main為`86a484569459efe855a51c0910bad0d4e48294c7`（保留12/12最新派工），由此建立`codex/readable-photo-filenames`。使用者原ZIP、原JPEG及私人備份未改。
- field-camera.js新增共用命名函式：ZIP工種_序號_照片.zip，選取JPEG工種_序號_001.jpg，缺序號依案號／短碼回退；前導零與0保留、檔名安全清理及長度限制。拍後與相簿單張下載／分享用工種／序號＋臺灣拍攝時間，缺時間用照片短碼。JSON file同步新名稱，原taskId／photoId、SHA-256、JPEG位元組、任務及照片記錄均不改；不以檔名重新識別。六個現場相機資源更新為field-readable-photo-names-20261214。
- 實測node tests/photo-export-identity.test.cjs通過，涵蓋三工種、文件UUID、前導零、0、缺欄、非法字元／容量、臺灣跨日、原ID與bytes／hash、錯案／重複／路徑阻擋。更新既有bulk_photos_qa.py，真正下載及分享ZIP核對工種／序號／張次與原JPEG／manifest；人員及廠商、勾選／全選、分享取消／重試、ZIP失敗及原子刪除保護通過。field_photo_flow_qa.py單張命名及既有拍照／保存／分享／GPS失敗回復回歸通過。兩支均隔離Edge、合成資料、pageerror=0；node語法、diff及公開data不變檢查通過，詳verification/readable-photo-filenames.json。
- [ADR-0027](adr/0027-readable-photo-filenames.md)局部取代0026舊檔名部分；規格R-23及照片契約同步。未改管理舊camera.js、獨立編排器或舊ZIP，不新增schema／儲存欄位。未手機實機、Safari／LINE；此輪尚未推送、合併或部署，僅交付本機版本。提交查git log -1 -- docs/verification/readable-photo-filenames.json。既有照片在新版重新匯出即可，不需重拍。


## Photosheet 端接續PR #62（2026-12-11，本機驗證）

- 讀取原草稿PR #62、契約、ADR-0026及最新主線；開工main乾淨，fetch後origin/main為aea7e61c16c659757b38b802c4c4ece4aed4e85f，PR頭c9eec48d2a8c7d5759aec0cb744bf91e7b3c9a8d，無衝突。切至同名本機codex/photo-task-id-zip，不覆寫使用者改動。
- 獨立重跑node tests/photo-export-identity.test.cjs及Windows Edge隔離相簿bulk_photos_qa.py通過；不是沿用原作者的報告。實際ZIP解壓逐張驗原JPEG位元組／photoId／taskId／SHA-256，人員及廠商files-only分享、取消／重新手勢、ZIP失敗保留、批次刪除交易失敗／重試及重載均過，pageerror=0。
- 審查發現六個現場入口未更新field-camera.js資源版本，補為field-photo-task-id-20261211，避免日後發布讀到舊快取；僅HTML引用更新，不改拍攝、資料或分享演算法。現場拍照流程必要回歸、實際命令及結果見verification/pr62-photosheet-maintainer.json。
- field_photo_flow首輪在等待下載逾時，探針確認headless Edge原生navigator.canShare回true，進入分享而非測試預設下載；先明確設不支援分享驗下載回退，後段保留原成功／取消／失敗shim。第二輪全部斷言通過但Windows清理暫存saved.jpg失敗，原因Pillow Image.open未關閉；改用with關閉檔案。第三輪完整exit 0且pageerror=0；沒有改產品行為、調寬timeout或略過驗證。
- 沒有連接真手機、Safari或LINE；補入docs/photo-export-identity.md待驗清單。獨立照片編排器未修改／未在本輪重跑。此輪只做本機接續，仍維持Draft PR，未推送、合併或部署；先取得能載入此版本的HTTPS測試環境，再由實機驗收，不用桌面模擬宣稱手機通過。交付commit查git log -1 -- docs/verification/pr62-photosheet-maintainer.json。


## 照片 ZIP 原始任務 ID 清單（2026-12-11，草稿待整合）

基準 main：aea7e61c16c659757b38b802c4c4ece4aed4e85f。現場批次 ZIP 增加 photosheet-photos.json（photosheet-photo-export/schemaVersion 1），逐張記 file、photoId、照片記錄的原始 taskId、實際匯出 JPEG 的小寫 SHA-256。JPEG 位元組、命名／排序、勾選範圍及 files-only 分享保持原樣。當案與照片 taskId 不符、照片ID／檔名重複時停止打包並保留資料。單張 JPEG 分享不額外附清單。

此為 Photosheet 輸出端修改，交由本專案審查；不安裝或改寫獨立照片編排器。格式可供編排器1.14.0既有ZIP消費端依原ID配對；SHA-256只檢查完整性，不認證來源。不同來源重用ID仍須核對備份批次。無ID舊照片不能從安全化檔名復原原ID。公開data、原照片／備份、派工狀態、完成判斷均不改；不新增回傳API、資料庫或OCR。

實測：node tests/photo-export-identity.test.cjs 通過；更新 tests/bulk_photos_qa.py 的ZIP驗收後，以 pinned main 靜態頁及完全相符的 vendor Git blob、合成資料、Windows Edge/Chromium 隔離設定檔通過。涵蓋清單原photoId／taskId／SHA-256、JPEG原位元組、碰撞安全檔名、勾選／全選、人員／廠商、分享成功／取消／再次手勢、ZIP失敗保留、刪除原子回滾／重試、其他任務／人員保留、重載一致及360／390／844px寬度。Windows測試用PYTHONUTF8=1及PHOTOSHEET_CHROMIUM指定Edge；只使用127.0.0.1，證據留本機不提交。

未驗證 iPhone Safari、LINE與真正手機拍照／傳檔，不把瀏覽器模擬當實機結果。此交付只建草稿PR，不合併、不部署。維護者後續先用手機匯出含清單ZIP，搭配同來源管理備份在編排器核對跨工種同地號、同案多張、缺失ID，再決定整合發布。契約見[照片ZIP任務識別](photo-export-identity.md)，決策見[ADR-0026](adr/0026-photo-task-identity.md)。

## 整合PR #57：文件來源與地籍回傳（2026-12-08）

- 使用者在授權直接部署月統計移除後，要求一併解決草稿PR #57。最新主線`6638f27ce020815da28212cbe01674ae1193c771`已含PR #61月統計移除及PR #60地籍圖庫；PR #57原頭為`6b9f8880a8101b68e663e611e259e794d7b4f4d5`。由原PR頭建立同名本機分支`codex/document-source-geo-return`，合併origin/main保留原兩筆提交，不重寫歷史。
- 三個實際內容衝突：index.html資源版本、規格R-28、ADR索引編號。保留多選地圖R-28、圖庫R-29、ADR-0021至0024、完整月統計移除及最新公開data，草稿新增決策改編ADR-0025、文件來源規格改R-30。移除Excel入口／file input／excel.js／事件，保留ExcelJS文件輸出與舊parser檔、歷史任務ID、手動新增、備份／還原及派工。schema不變；實際下載備份檢查features與task.landArea保留。
- 本輪實測：4檔Node單元／必要回歸通過；文件匯入瀏覽器（新增真XLSX下載／解壓內容與管理備份下載檢查）、緊湊管理、文件來源KML配對、人員／廠商發布、自動分派、圖庫瀏覽器共5支瀏覽器suite通過。自動分派改驗文件JSON新案未指派，再明確點自動分派，保留第三人、舊案鎖／完成與儲存失敗回復。320／390／844／1440px工具10鈕、無月統計、無溢出。完整命令與結果見verification/pr57-document-source-integration.json。
- 開發中首輪兩支Python瀏覽器同時啟動，在人員篩選初始化等待逾時；診斷獨立頁options=5且document input存在。改用明確UTF-8 MIME的Node本機伺服器並序列重跑，兩支均過，無調寬timeout／移除assert；根因未證明，不將此寫成產品資料問題。
- 本輪未讀私人來源，不改公開data、六個現場HTML、照片或備份格式，未修改CW015專案。原PR聲稱的CW015九組及跨兩專案測試為原作者歷史結果，本輪未重跑；不合併成今日全綠。舊browser_qa／performance_qa的Excel UI場景屬歷史，現行文件接收與效能證據依新來源suite，不恢復Excel入口迎合舊測試。未手機實機、WebKit、相機全套或外部圖資。
- 月統計版本PR #61已合併，Pages [run 48037458762](https://github.com/Corry-Hsu/photosheet/actions/runs/48037458762) completed/success，來源6638f27。本輪PR #57將依使用者部署授權推送、轉ready並合併；最終合併及部署狀態以PR #57／其來源commit的Actions及線上版本檢查為準，完成前不聲稱新版已上線。交付提交以git log查本節。


## 移除管理頁每月統計（2026-12-08，Asia/Taipei）

- 使用者截圖圈選每月統計，表示功能已加入地籍文件產生器，要求管理頁移除。先讀AGENTS／規格／ADR／交接，工作目錄乾淨，fetch確認origin/main為`c785c1735f0326b67cd495453954e851f94ef1cc`；由此建立`codex/remove-manager-monthly-stats`。未改另一專案或據此宣稱其統計已驗收。
- 移除管理HTML統計區塊、月份選單、專用JS／CSS及app掛接更新，刪除已無用途的專用測試。工具改全寬，更新管理CSS及app資源版本；任務清單摘要、搜尋／日期／類型／完成篩選、匯入文件、備份、地籍圖庫、派工與廠商入口保留。
- 規格R-26／D17／D18同步，[ADR-0024](adr/0024-remove-manager-monthly-statistics.md)取代0015管理統計並局部取代0016並排；歷史ADR及驗證紀錄保留。
- 實際執行既有admin_compact_qa.py，更新為驗證統計DOM／資源／模組不存在、11個管理按鈕及工具全寬；320／390／844／1440px無橫向溢出，手機控制44px、桌面36px，第一筆任務top為723／723／643／358px。篩選、日期展開、廠商入口、新增對話框、發布確認、刪除取消、地圖切換及導航入口可用，頁面錯誤0。node --check app.js及git diff --check通過。詳見verification/remove-manager-monthly-statistics.json。
- 沒有資料遷移或state／geo／photos寫入改動，公開data與原始地籍檔／私人備份未變。截圖僅合成資料存系統暫存目錄，不提交。未跑全套、實機、WebKit或另一專案；尚未推送、合併或部署。交付commit查`git log -1 -- docs/verification/remove-manager-monthly-statistics.json`。


## 本機接續：線上地籍範圍圖庫（2026-12-03，Asia/Taipei）

- 在既有 `D:\MyGithub\photosheet` 接續，未clone。先讀外部交接包所有docs及本庫AGENTS／規格／ADR／交接；開工main工作目錄乾淨。fetch最初受網路沙箱阻擋，讀取授權後成功；HEAD及最新origin/main均為`7c582dc0d0d294581d31b6ccea6361d8c0f048a8`。建立`codex/online-parcel-catalog`，無使用者未提交改動需搬移。交付commit查`git log -1 -- docs/verification/online-parcel-catalog.json`。
- 新增重用core.js的唯讀KML轉換器、白名單／hash／重跑驗證器、兩級按需圖庫、管理專用載入與IDB v3快取。管理render涵蓋啟動／匯入／手動／修改地號／文件交換／還原；最多4並行，hash校驗、20秒逾時、重試與過期取消。state／geo同交易比對後只追加需求geo；來源meta及衝突同交易寫入，不寫任務／照片或改導航、面積。既有本機同鍵原ID及人工選擇保留，不自動聯集或替換；多邊形順序不作假衝突。新版分頁升級阻擋有提示。
- 真資料5306 KML／172482322 bytes；205294 Placemark、205292可解析、185135唯一地號、204705片段、3821孔洞；587重複片段、14211多片段鍵。2地物無效邊界排除，4提醒，0轉換錯誤。來源前後hash皆相同。輸出890段／1780 hash檔＋catalog，119485141 bytes；最大幾何分片957756 bytes，catalog243987 bytes；版本`3d700ee5efa638048110035691efb631e49546062086010c4594d1bd516a500d`。兩份實際輸出逐檔一致，全檔白名單、hash、索引引用及幾何檢查通過。XML無需重新匯出，未改來源、未公開原檔。
- 使用者提供的私人備份唯讀核對：957案／1767地號列、原geo4831；空geo能從圖庫取631筆，保留備份則補491至5322筆。既有4831筆逐筆保留，任務JSON於啟動既有日期政策後到圖庫完成完全不變，2筆導航及2筆人工選擇保留。合併後941案完整、7案部分、9案無範圍，無歧義及實際形狀衝突。細節僅 `.local/backup-unmatched-private.json`；未複製備份到庫內，備份檔與六份公開派工JSON的SHA皆未改。
- 實際驗證：5檔Node單元／必要回歸、新瀏覽器圖庫suite（真資料＋私人備份、空geo／保留geo／實際還原UI、版本快取、離線／404／逾時／壞JSON/schema/hash、刪除／跨頁競態、cache quota／真交易abort與重試）、既有code_kml／selected_task_map／parcel_add／admin_basemap／manual_delete及Node文件匯入瀏覽器共7組瀏覽器套件通過。圖庫suite頁面錯誤0；JS語法及diff檢查通過。完整命令、測量機器、結果、失敗原因及A01–A18範圍見[驗證紀錄](verification/online-parcel-catalog.json)，不稱全套或全部驗收完成。
- 固定957案集合首次411請求／27111526 bytes／本機loopback約2–3秒，最多4並行；同版重開1請求／243987 bytes。正式build16.648秒、重跑17.731秒、冷讀盤點91.632秒，非網路速度承諾或效能門檻。
- 開發失敗保留：新module括號、測試server charset／路徑與等待競態均已修；Windows套件／暫存路徑／cp950、舊Playwright關閉錯誤及HTTP日誌阻塞造成的首輪失敗，改用本機忽略的Python3.12依賴與安靜伺服器後重跑。部分並行首輪有DocumentTaskCore暫時未定義，獨立重跑無誤，根因未證明；未隱藏assert。真IDB abort測試抓到重複abort已完成交易的例外，已防護並以零pageerror重驗。
- 未採全KML全載、後端、登入、寫入憑證、全圖庫發現場、來源原檔上Git或自動取代人工範圍。同步[規格R-29](SPECIFICATION.md)、[ADR-0023](adr/0023-online-parcel-catalog.md)、[圖庫操作與發布](land-geometry.md)。備份還原保留獨立快取／照片，geo可重新補抓；舊hash檔不自動清理。
- 待辦／限制：A08尚未逐一用每種匯入UI隔離驗證新自動載入時序，A15未實際逐一下載全部六入口的新包；既有對應回歸及共用程式通過。未實機、WebKit、真公網速度、獨立GIS核界；2無效來源地物及16缺漏任務需後續補資料，禁止猜配。來源公開授權文件尚未提供。未推送、合併或部署，A18待取得發布授權後核對Pages來源commit、新索引與真任務抽樣；P0原生多頁GPS未解等歷史限制保留。


## 最新修正：管理頁可逐筆刪除匯入任務（2026-11-26，Asia/Taipei）

- 開工核對：工作目錄乾淨，重新fetch main為`ddad59222b17e435dd0f2c070524a56cf20b8639`，保留11/26最新公開資料。從origin/main建立`fix/delete-imported-tasks`，PR直接對main；使用者「繼續」後核對保留同一工作目錄變更，未重做或覆蓋其他改動。
- 問題：既有R-04只允許manual來源，Excel／文件等跨來源重複案沒有刪除入口。使用者截圖兩案期限不同，未取得實際task.id及來源，重複產生完整歷史未確認；不猜哪筆應保留。
- 修改／理由：管理清單與詳情各來源均可逐筆刪除，確認列來源、ID、類型／案號、全部地號、成果日與期限；詳情顯示來源與可換行ID，文件來源不再顯示原表第0列。只刪唯一task.id，缺／空／重複ID拒絕；沿用儲存中停用、失敗回復、選取／地圖／分頁及統計更新，照片與共用地籍不刪、人員／廠商不能刪。R-04／D03與[ADR-0022](adr/0022-manager-delete-imported-tasks.md)同步取代舊來源限制。
- 未採／影響：不自動合併或判重、不依地號／期限猜保留案、不批次清舊案、不改來源檔、公開data或GitHub，不新增刪除墓碑。本機刪除已發布案仍需工作區另行移除重發；重匯原檔可能重新加入。只改app.js刪除來源／顯示、管理ID換行CSS與index資源版本，不改相機、資料契約或檔案內容。
- 實際驗證：各來源刪除（沿用檔名manual_delete_qa.py）、多選地圖、月統計、文件任務匯入四組瀏覽器測試通過；node --check app.js及git diff --check通過。驗證相同地號但不同ID與期限保留為兩案、文件刪除取消／失敗／重試、空serial Excel刪除、重複／不存在ID阻擋、原交易／選取／地圖／分頁、未刪案／照片／共用地籍與人員／廠商隔離。命令與hash見[驗證紀錄](verification/delete-imported-tasks.json)。
- 開發中失敗：原測試假定只有一個刪除鈕，新版有三個而strict locator失敗，改以精確目標ID操作；文件寫入失敗後重試逾時，診斷為測試重載後沿用已失效window.originalPut，改在當前頁重新保存／還原Store.put後通過。未將這些fixture問題改寫為產品交易故障，沒有刪去保護斷言求綠。
- Pages：main ddad592的[run 45778790614](https://github.com/Corry-Hsu/photosheet/actions/runs/45778790614) completed/success；本修正尚未部署，交付commit由git log -1 -- app.js查詢。沒有讀取或刪除使用者本機真案，也未提交使用者截圖、原Excel／XML、照片、備份或原始evidence。
- 限制／下一步：無自動跨來源去重與永久排除重匯；照片仍存本機但建議刪前備份，若task.id本身重複需先備份核對。未跑全套、實機、WebKit，P0原生多頁GPS未解仍保留。審查本PR合入main、核對Pages後，由管理者在原瀏覽器核對來源／期限逐筆刪多出的一案，必要時另處理公開派工。


## 最新功能：管理多選任務KML總覽

- 開工：工作目錄乾淨，fetch主線已到`11b1c236395e52d55bdb43a21c1d91382d8caaaf`，包含文件任務交換與後續資料補充；從origin/main建立`feat/selected-task-map-overview`，PR直接對main，沒有覆蓋使用者改動。前次交接SHA不是本次HEAD。
- 修改與理由：管理多選後畫全部選取任務的唯一配對地籍，共用feature.id去重，一案多地號／孔洞／MultiPolygon保留。新增批次「查看選取範圍」，手機可直接切圖並縮放；原地圖縮放鈕也採選取集合。跨頁與仍保留勾選的篩選外任務納入；一般重繪不強制拉回視野。
- 導航與缺漏：多選時移除單案導航釘、取消入口設定模式並停用地圖入口修改，避免誤改。單筆／清除恢復單案；刪除／可見來源變更清理選取與圖層。缺漏或歧義不猜測，無範圍不畫假導航地籍；狀態簡短提示。選取集合優先於聚焦；需單案地圖核對時可清除選取。
- 未採與影響：不只畫當頁、不重複疊共用範圍、不改任務ID或拆地號，不新增後端／路線排序。只改app.js管理分支、index批次按鈕與JS版本；公開data、文件交換契約、現場相機、照片都不改。[ADR-0021](adr/0021-selected-task-map-overview.md)與R-28同步；沿用0004／0006／0012，其多選單案呈現由本次擴充。
- 實測：新`selected_task_map_qa.py`及`manual_delete_qa.py`、`admin_basemap_qa.py`、`admin_scope_completion_qa.py`、`admin_history_qa.py`、`parcel_add_qa.py`、`document-task-import-browser.test.cjs`共七組通過。新suite以26筆合成案件／7圖形驗證多地號、共用去重、孔洞／多區塊、跨頁／篩選、缺漏／歧義、fitBounds、320–1440px、導航不誤寫、刪選中案但留照片地籍及現場單案隔離。JS語法／diff檢查通過，命令及hash見[驗證紀錄](verification/selected-task-map-overview.json)。
- 初次失敗與修正：新suite在手機已切地圖後點清單內的批次鈕，因清單頁籤隱藏而逾時；改成先切回任務清單再操作，未用force繞過。Node文件匯入回歸找不到預設Chromium，為該suite加PHOTOSHEET_CHROMIUM選項，指定/usr/bin/chromium後完整通過。沒有忽略失敗或改產品規則求綠。
- Pages：查main11b1c23的[run 45160815326](https://github.com/Corry-Hsu/photosheet/actions/runs/45160815326) completed/success；本版尚未部署。交付commit可用`git log -1 -- app.js`查詢。截圖只含虛構資料存/tmp，未提交私人evidence、照片、原Excel/XML或管理備份。
- 限制／下一步：未跑全套、實機、WebKit、大量KML效能與圖資真實可用性；P0原生多頁GPS仍未解。總覽只能畫本機已有且唯一配對範圍，遠距多案縮放後每塊可能較小。審查本PR合入main後核對Pages，於原管理裝置匯入地籍後勾選並查看總覽。


## 文件任務交換與差異合併（2026-11-23，Asia/Taipei）

- 基準main為`6bb7a1560c382c7d45a4817c8d5f8c7a59846bf6`；本機獨立快照保留#55及原資料，不修改公開data。
- 新增管理頁「匯入文件任務」，接收cw015-dispatch-tasks/schemaVersion1。新案未指派追加，既有案逐欄勾選；原ID與多地號、未知欄位及人員／設定保留。拒絕指派／完成／導航等受保護輸入，同ID工種變更拒絕。
- app.js接上管理端模組與原子提交。預覽比對本頁與IndexedDB state/geo，競態拒絕，寫入失敗全回滾，photos store不寫入；舊案更正成果日不解除原鎖。新KML可追加，衝突保留派工端。現場相機及六入口HTML不修改。
- 實測：`node tests/document-task-core.test.cjs`及`node tests/document-task-import-browser.test.cjs`通過。真Edge/Chromium合成UI驗證追加／選欄、六項工作、派工生命週期／導航／照片／無關案／設定保留、重匯、其他視窗競態、儲存失敗回滾及原廠商發布包驗證。全部封鎖外網，只用合成資料；evidence不提交。
- 未測全套相機、WebKit／iPhone／Android與外部圖資。文件端另有跨兩端的真匯出下載測試；不將其私密Excel／照片／管理備份帶入本庫。[交換操作](document-task-exchange.md)、[ADR-0020](adr/0020-document-task-exchange.md)。
- 此紀錄不宣稱已合併或部署。正式使用須先合併接收端並核對Pages，在原管理裝置匯入；交換JSON不能放進公開data，發布沿用原流程。

## 最新修正：照片分享僅傳檔案（2026-11-23，Asia/Taipei）

- 開工核對：工作目錄乾淨，fetch確認main為`24f6822621111e8d7b71b28bbce0b0a0ffd89884`（#54已合併）。由origin/main建立`fix/file-only-photo-share`，PR直接對main，保留現有資料與圓形快門，無覆蓋使用者改動。
- 修改與理由：LINE截圖的額外「任務照片 ZIP」對應程式主動傳入的title；單張JPEG也有「任務照片」。兩處navigator.share均改成只傳files，不附title／text／url。拍後與放大檢視共用saveImage，人員／廠商ZIP共用shareArchive，檔名與內容不變。六入口JS版本更新。[ADR-0019](adr/0019-file-only-photo-sharing.md)補充0010並取代附title行為，規格R-23同步。
- 未採與影響：不改LINE或發訊息、不新增API、不改ZIP檔名／位元組、不移除頁面相簿標題，也不改相機／GPS／保存。保留單張分享失敗下載、ZIP手勢失效後再次分享／下載、取消不刪照片與批刪失敗回復。公開data未變，截圖與原始evidence不提交。
- 實測與失敗：新增payload完整鍵值檢查後，修正前bulk suite因仍有title而exit 1；移除後`PHOTOSHEET_TEST_URL=http://127.0.0.1:8817/ python tests/bulk_photos_qa.py`及同URL的`field_photo_flow_qa.py`兩組通過。涵蓋JPEG拍後／放大分享、人員／廠商ZIP只含files、取消保留、JPEG失敗下載同位元組、ZIP再次手勢分享、ZIP選取內容及本機資料保護。`node --check field-camera.js`與`git diff --check`通過。見[驗證紀錄](verification/file-only-photo-share.json)。
- Pages：main24f6822的[run 45034047129](https://github.com/Corry-Hsu/photosheet/actions/runs/45034047129) completed/success；本次尚未合併部署。交付commit可由`git log -1 -- field-camera.js`查詢。
- 限制／下一步：瀏覽器模擬分享面板，未對真實LINE傳送，未跑iPhone／Android、WebKit或全套；不能推定所有LINE版本最終呈現一致。P0原生多頁GPS限制仍保留。合併本次直接對main的PR，核對Pages來源後，在使用者手機分享一份ZIP與JPEG確認沒有額外文字。


## 前版功能：中央圓形快門、上方鏡頭／倍率

- 開工核對：工作目錄乾淨，重新fetch確認main已到`67c6e030aed2fe5d3fe23dc04e7a59dbf96acbf6`（#53已合併）。本次從origin/main建立`feat/round-shutter-top-optics`，PR直接對main，無前置分支依賴。保留#52及後續既有資料，沒有使用者未提交改動被覆蓋。
- 修改與理由：依使用者參考相機，快門改為76px白色圓形、底部中央、無可見文字；保留原生button、「拍照」無障礙名稱、焦點與鍵盤操作。鏡頭／倍率移到取景上方，和標題共同固定；寬橫式的設定一列，快門仍底部中央。兩區由取景隔開，拍後設定隱藏與文字儲存／重試沿用。
- 未採與影響：未增加2×、錄影、濾鏡／定時器／縮圖，未縮小鏡頭控制或收合選單，未加教學、裁切影像或改取像／GPS／浮水印／存檔邏輯。`field-camera.js`只調整生成HTML位置與快門無障礙標籤，CSS調整固定上下區；六個現場HTML更新JS/CSS資源版本。公開data及管理頁不變。[ADR-0018](adr/0018-round-shutter-top-optics.md)取代0017呈現與0009橫式共列部分，R-19同步。
- 實際驗證：8816本機網站，`full_width_camera_qa.py`、`camera_optics_qa.py`、`field_photo_flow_qa.py`、`full_frame_live_qa.py`四組Chromium合成測試通過，無新增失敗。人員／廠商四種視窗驗證圓形76px／置中、可存取名稱及Enter拍攝、鏡頭44px、間隔點擊不拍照、快門可達、拍後設定隱藏、鏡頭備援與串流沿用、GPS／寫入失敗重試、完整尺寸／EXIF／長邊浮水印。`node --check field-camera.js`與`git diff --check`通過。命令及來源hash見[驗證紀錄](verification/round-shutter-top-optics.json)。
- 間隔量測：390×844為594px、320×568為318px、600×320為114px、844×390為184px；人員／廠商相同，這是合成視窗的上下控制距離，不是所有裝置保證。上方固定區與底部快門占空間，長影像仍需捲動。
- Pages：main `67c6e03`的[run 45020167897](https://github.com/Corry-Hsu/photosheet/actions/runs/45020167897) completed/success；本次尚未合併部署。交付commit以`git log -1 -- field-camera.js field-camera.css`查詢，未提交參考照片／私人evidence。
- 已知限制／下一步：未跑全套18組、WebKit、實機／原生鏡頭及私人原檔；P0原生多頁GPS未解狀態保留。合併本次直接對main的PR後核對Pages，再於手機確認直／橫式可達性、上方設定、圓形快門與拍後重試。


## 最新資料發布：人員一／二調整（2026-11-22）

- 起點：重新fetch主線 `290d75352d05c81420610d5998f535f3b638e97a`，建立獨立資料分支；已有#48、#50、#51主線變更全部保留。下方11/20的未合併敘述是當時歷史，不能當目前狀態。
- 人員一：依使用者指示移除原11筆任務及8筆舊地籍，改為人員二移入的本漁段349／成果2026-11-17兩筆（砍樹:153、雜草垃圾:704）；負責人改p1，日期、全部地籍、工作內容、導航及其他任務欄位保留。
- 人員二：移出上述兩筆；保留雜草垃圾:708（東港鎮東新段677／成果2026-11-19）全部內容，參照vendor-3加入圍籬:66（東港鎮龍帝段898、899／成果2026-10-07）及兩筆KML。最終2任務、3圖形；人員一2任務、1共用圖形。
- 發布批次：`2026-11-22-reassign-p1`、`2026-11-22-reassign-p2`，generatedAt更新。這是明確整份重排重發，不是工作區一般追加；新batch讓舊裝置入口override不蓋過本次來源導航，保留任務的導航原值仍不變。
- 其他入口及vendor-3來源未修改；沒有刪除原廠商任務，沒有新增或改寫HTML、JS、CSS，也沒有改全域鄉鎮自派規則。這次本漁段給p1為使用者指定的個案調整。
- 驗證：六份派工均通過DispatchPlan.validate；無重複ID、每個地號唯一KML、保留／移入／追加欄位與來源語意比對通過。隔離Chromium以實際新JSON驗證兩個入口、四任務、1／1／1／2個地籍範圍、導航目的地與原資料相同；新批次忽略舊override、本機既有照片仍保存、390px無溢出。測試以task.id選取，不以期限排序後的位置猜任務。見[資料及瀏覽器驗證](verification/2026-11-22-worker-transfer.json)。
- 本次沿用[ADR-0011](adr/0011-safe-dispatch-workbench.md)與R-24，不虛構新架構決策；未重跑相機／完整應用套件，不把本次資料驗證當全套綠燈。
- 上線後：兩個人員頁重新整理派工資料。管理者本機IndexedDB不會自動同步GitHub，下一次完整快照發布前需帶入此調整或以線上基準整理，避免舊本機資料回蓋。本機照片不刪除、不回傳，也不隨任務跨person搬移。
- 交付commit以 `git log -1 -- data/worker-1.json data/worker-2.json` 查詢；合併後檢查Pages提交與線上JSON。這段文件不預填尚未發生的部署成功。

---

歷史完整基準驗證日：**2026-11-20，Asia/Taipei**。閱讀順序：[規格](SPECIFICATION.md) → [ADR索引](adr/README.md) → 本文件 → [新對話指令](START_HERE.md)。

## 最新版：鏡頭／倍率與快門分隔

- 開工核對：工作目錄乾淨，重新fetch後主線為`354a90cceb14c007cf83c33d6b4b110cff80f3ca`，包含PR #51月統計／緊湊版整合及PR #52資料更新。本次從origin/main建立`fix/camera-control-separation`，PR直接對main，無前置分支依賴，無覆蓋使用者改動。
- 修改與理由：使用者手機截圖指出鏡頭／倍率與快門緊鄰容易誤按；`field-camera.css`在直式加入上下分隔線與空間、600px以上橫式改左右分區，維持原控制大小。實測間隔25／45 CSS px，鏡頭／倍率44px高、快門54px高；拍後設定區隱藏時移除分隔。六個現場HTML更新CSS版本。
- 未採與影響：未縮按鈕、收合鏡頭、復活滑桿或常駐說明，未改拍攝JS、比例、倍率能力、定位／存檔／連拍及本機照片規則。直式控制列略增高，沿用原比例滿寬可捲動。[ADR-0017](adr/0017-camera-action-separation.md)局部取代0009控制緊鄰排列；規格R-19／20語意沿用。
- 實際驗證：`PHOTOSHEET_TEST_URL=http://127.0.0.1:8815/ python tests/full_width_camera_qa.py`、同URL的`camera_optics_qa.py`與`field_photo_flow_qa.py`三組通過，無新增失敗；`git diff --check`通過。人員／廠商各測390×844、320×568、600×320、844×390，分隔空間點擊不拍照、按鈕尺寸及快門可達、取景滿寬不裁切、拍後分隔移除、鏡頭備援、串流沿用、GPS／寫入失敗重試仍正常。詳見[驗證紀錄](verification/camera-action-separation.json)。
- 資料與Pages：公開data沿用最新354a90c，未回退前次資料、未提交使用者截圖或其他私人evidence。查main的[run 45018182209](https://github.com/Corry-Hsu/photosheet/actions/runs/45018182209) completed/success；本次功能分支尚未部署。最終commit用`git log -1 -- field-camera.css`查詢。
- 已知限制／下一步：合成鏡頭與GPS驗證不等於iPhone實機誤觸率或原生鏡頭驗收；未跑全套18組、WebKit、實機及私人原檔，P0原生多頁GPS未解仍保留。先合併本次直接對main的PR，再核對Pages來源，於使用者手機試直／橫式、鏡頭切換及連拍。


## 前版：管理頁緊湊化（2026-11-20）

- 起點與主線：開工工作目錄乾淨；重新fetch確認主線仍為`2d0b13c`，本次從月統計PR #49的`2dc059396345f311f51ba2941af66dc13a30ce40`建立`feat/compact-admin-layout`。功能PR以`feat/admin-monthly-statistics`為base，需先合併#48、#49，再改指main。無覆蓋使用者改動；本版commit用`git log -1 -- admin-compact.css`查詢。
- 修改／理由：工具與月統計在桌面並排，手機工具四欄（兩個發布鈕各跨兩欄）；整合搜尋、類型、人員、完成及日期篩選，減少頁首／面板／表格／任務列留白。首頁品牌副標、操作教學、廠商JSON與月統計長說明、靜態地圖教學移除，按鈕短標題取代冗長標題。所有10個管理功能及廠商入口仍可用。
- 保留與未採：保留成果月份、件／筆、清單範圍／隱藏數及任務資料，發布與刪除確認、儲存／地籍進度／錯誤、圖資來源／日期／備援訊息仍在操作當下顯示。未全站隱藏p或muted、未縮現場相機、未刪功能、未裁切地號、未改資料。[ADR-0016](adr/0016-compact-manager-layout.md)局部取代0015呈現方式，統計口徑不變；規格R-15／D18同步。
- 影響模組：`index.html`、管理專用`admin-compact.css`、`app.js`管理清單範圍短文案。CSS只在管理頁載入；派工與相機／GPS／照片資料契約不變，公開data未變。
- 前後量測：同一組12件虛構資料、960px視窗高度。1440px第一列由1100.19→392px，390px由1562.78→810px，320px由1961.38→842px；月統計390px由400.78→182px。手機控制至少44px高，桌面一般控制至少36px高；320／390／844／1440px皆無橫向溢出。窄手機仍需捲動，非一屏看完的保證。
- 實測：新`admin_compact_qa.py`與`admin_monthly_stats_qa.py`、`admin_scope_completion_qa.py`、`manual_delete_qa.py`、`admin_basemap_qa.py`必要回歸共5組通過。涵蓋月份／篩選、真實新增／編輯／刪除／失敗回復與照片保留、完成／空發布、管理地圖入口／來源／備援／現場隔離。`node --check app.js`、`git diff --check`通過。命令、前後量測及檔案hash見[緊湊版驗證](verification/2026-11-20-compact-admin.json)。
- 開發中失敗：首輪320px第一列1018px，未通過850px門檻；進一步調整工具欄數、縮短按鈕與合併日期篩選後842px通過，未放寬最終門檻。另外補查手機展開日期篩選發現橫向溢出，改成展開時獨佔整列與日期欄位自適寬度，重跑新版suite在四種寬度皆通過。截圖與原始日誌只存本機`/tmp`／evidence，未提交。
- Pages：查主線`2d0b13c`的[run 44646964050](https://github.com/Corry-Hsu/photosheet/actions/runs/44646964050) completed/success，本功能尚未合併部署。下一步依序合併前置PR與本版，再核對Pages來源及實機布局。
- 限制：本次無全套18組、WebKit、實機、私人原Excel／XML／大檔及圖資供應商可用性證據；P0原生多頁GPS未解仍保留。未提交私人檔案、公開派工變更或GitHub寫入憑證。


## 前版功能：管理頁每月任務統計（2026-11-20）

本節為本次功能交付；以下P0及第1–6節保留歷史，未將不同版本測試合併為全綠。

- 開工檢查：工作目錄乾淨，fetch後主線為`2d0b13c`，本次從PR #48的`7a1b75c0bd50e4b4292f1f618f19812cb06a2fbf`建立獨立功能分支`feat/admin-monthly-statistics`；PR以`fix/verification-baseline`為基底，須先合併#48再將功能PR改指main。無使用者改動被覆蓋。交付commit由`git log -1 -- admin-monthly-stats.js`查詢。
- 修改：新增管理專用`admin-monthly-stats.js`／CSS與`index.html`統計區，`app.js`的管理render更新統計。預設臺灣本月，可選上月，民國年月；三類與合計各列案件／地號筆數。
- 理由與口徑：依成果日期計入本機全部任務，包括已完成、隱藏舊案、未指派與重新開放。一任務一件，地號逐案累加；同地號跨案計多筆，不以案號合併，不讀三人／三廠商派工包加總。缺日期／無效日期不計，零資料顯示0。
- 未採：只算目前可見／當頁、以期限或實拍日分月、跨案去重地號、切換統計月便加回舊案、任意歷史月份或遠端同步。[ADR-0015](adr/0015-admin-monthly-statistics.md)局部取代R-06對新月統計的可見範圍限制；既有清單摘要、篩選／指派／完成／發布與照片保護保持原行為。
- 影響：管理新增／刪除、改地號／日期、匯入／還原後即時計算，搜尋或完成篩選不影響月總數。聚焦／回前景即檢查月份，前景每分鐘檢查月界，跨月保留相對本月／上月，重載預設本月。現場頁不載入統計模組；無新儲存欄位、資料遷移、API或公開data變更。
- 實際驗證：`node --test tests/core.test.cjs tests/admin-monthly-stats.test.cjs`通過（core原21個檢查＋新2個test）；新瀏覽器`admin_monthly_stats_qa.py`及必要回歸`admin_scope_completion_qa.py`、`admin_history_qa.py`三組通過。驗證使用者72件／153筆範例、已完成／隱藏／零值、清單篩選獨立、真實新增／改地號／改成果日／刪除與失敗回復、重載、臺灣跨年、320–1440px及人員頁隔離。`node --check`兩個變更JS、`git diff --check`通過。
- 開發中失敗：舊8812伺服器無回應，改啟8813；測試直接evaluate回傳Store.put函式導致Playwright代為呼叫而報錯，改成不回傳函式的callback後通過。沒有為通過測試放寬產品規則。命令、修正前後結果與檔案SHA-256見[月統計驗證](verification/2026-11-20-monthly-stats.json)。
- Pages：重新查詢主線`2d0b13c`的[run 44646964050](https://github.com/Corry-Hsu/photosheet/actions/runs/44646964050) completed/success；功能分支未合併、尚未部署。未提交任何原始evidence、照片、私人Excel／XML或備份。
- 已知限制／下一步：數字只反映這個瀏覽器已匯入的資料；非全月唯一土地數，無跨裝置同步。本次未跑全套18組、實機、WebKit、私人原檔、圖資供應商；P0原生多頁GPS未解狀態仍保留。先審查並依序合併PR #48及本功能PR，再核對Pages來源commit及管理者本機資料。


## 本次接續：P0驗證修復（2026-11-20）

本節為最新接續結果；下方第1–6節保留PR #47的歷史紀錄，不把當時16/18改寫成今日全綠。

- 起點：重新clone並fetch後，main／HEAD同為 `2d0b13c0d5830307ed449bc5412d63644edb3762`（PR #47）；無既有使用者改動。最終版本以 `git log -1 -- tests/vendor_manual_qa.py docs/HANDOFF.md` 查詢，不自填尚未產生的SHA。
- 範圍：`tests/admin_scope_completion_qa.py`、`tests/vendor_manual_qa.py`、新增原生定位診斷探針與規格／ADR／交接。正式runtime與所有公開data不變。
- 修改與理由：K-01改核對四個可見任務ID和四筆隱藏數；K-02綜合測試改成頁面時鐘一致的callback GPS，先證明有效定位，再檢查定位失敗IDB零張、恢復後原影格重試一張、正確GPS／非空JPEG。存圖成功改讀實際IDB結果，避免Promise輪詢假陽性。
- 未採：還原舊文案、加長timeout求綠、略過廠商拍照、放寬GPS保護、改公開派工或新增後端。新[ADR-0014](adr/0014-clock-consistent-browser-gps-fixtures.md)補充0013，未取代任何產品決策。
- 修前實測：在起點重跑兩支，均exit 1，與K-01／K-02失敗位置相同。廠商多頁診斷：可見頁面，native定位maximumAge=Infinity成功但timestamp約比固定Date新25天；maximumAge=5000、timeout=1500則code 3逾時。
- 修後實測：兩支原腳本完整通過（廠商為合成callback定位），必要回歸`admin_history_qa.py`與`field_photo_flow_qa.py`通過；共4組，不是18組全套。無新pageerror。命令、環境及測試檔SHA-256見[P0紀錄](verification/2026-11-20-p0.json)。
- 原生最小探針：`PHOTOSHEET_TEST_URL=http://127.0.0.1:8812/ python tests/gps_clock_probe.py` exit 0。單頁原生Date與固定Date均能取得位置，立即與5.1秒後都成功；固定Date的age為負。**未重現多頁逾時，尚未證明時鐘差是唯一根因**。合成fixture修復不代表原生定位／實機問題已排除。
- Pages：本次查GitHub Actions，main `2d0b13c` 的[run 44646964050](https://github.com/Corry-Hsu/photosheet/actions/runs/44646964050) completed/success；本分支未合併部署。這是建置來源證據，未另作線上實機驗收。
- 下一步：審查本次測試／文件提交；K-01已修復，K-02的綜合回歸已穩定驗證但原生多頁根因仍未完全確認。至少iPhone Safari／Android Chrome各一台確認GPS拒絕／重試、連拍與背景恢復；私人原檔／圖資、WebKit及全套本次未跑。原生最小探針不是產品通過門檻。

原生對照補充：以起點的 `vendor_manual_qa.py` 只移除兩處 `clock.set_fixed_time(QA_NOW)` 後另存 `/tmp/vendor-native-date-control.py` 執行，仍在 `#capture-save` 等待逾時（exit 1）。因此不能把固定Date認定為充分或唯一原因；多頁／原生模擬定位交互作用仍待查。該暫存診斷不列入四組通過。

## 1. 版本與目前完成範圍

| 項目 | 可查證基準 |
|---|---|
| 儲存庫 | Corry-Hsu/photosheet，main |
| 實作＋公開資料基準 | `8258a4226ab3f62e10c0d1ebdcd83f58f631161f`（8258a42） |
| 最近功能變更 | PR #46，merge `05c03782a392e5d2f1765a7c86e2ad17a15d8812`：相機滿寬／去說明／後置超廣角優先 |
| 隨後資料提交 | `58a6a7c09e122aa476b046bb859d5afccf9cbe41`、`8258a4226ab3f62e10c0d1ebdcd83f58f631161f`：更新／移除部分worker/vendor JSON，非新相機程式 |
| package metadata | `photosheet-static`，`1.0.0-rc.1`，沒有宣稱正式SemVer新版本 |
| 檢查時Pages | built，main `/`，上述8258a42，Actions run [44257683651](https://github.com/Corry-Hsu/photosheet/actions/runs/44257683651) success |
| 網址 | https://corry-hsu.github.io/photosheet/ |
| 本次工作 | 規格、13份ADR、測試／問題基準、接力規則、README整合；**沒有改runtime或data** |

本文的基準SHA是被驗證的版本，不是聲稱本文自身SHA。文件merge後HEAD／Pages會有新的提交；前端與data仍是上述已驗證內容。本文自身版本用 `git log -1 -- docs/HANDOFF.md` 查詢，接手前一律重新fetch核對。

靜態派工、KML/XML索引、精簡面積、主動分配、廠商、工作區差異、文件、地圖、GPS、本機照片均已有實作。照片回傳、多人同步、OTP／裝置認證、自動認領、CW015 OCR／排版不在現行產品。歷史至少2張需求尚無現場強制門檻；目前人員顯示張數、廠商不計完成張數，沒有後端完成機制。

## 2. 公開派工資料快照

以實際 DispatchPlan.validate 驗證六份資料，格式及入口／標籤相符，未發現任務重複ID。這是資料結構驗證，不代表每案地籍完整、日期合理或現地導航已人工核對；不改動這些檔案。

| 檔案 | 任務 | 圖形 | 驗證／重複任務ID數 |
|---|---:|---:|---|
| `worker-1.json` | 11 | 8 | valid／0 |
| `worker-2.json` | 3 | 2 | valid／0 |
| `worker-3.json` | 0 | 0 | valid／0 |
| `vendor-1.json` | 12 | 10 | valid／0 |
| `vendor-2.json` | 4 | 4 | valid／0 |
| `vendor-3.json` | 3 | 6 | valid／0 |

檔案SHA-256及測試機器可讀紀錄見 [baseline.json](verification/2026-11-20-baseline.json)。不要用這些公共派工子集推定管理者本機Excel或私人備份有同樣筆數。

## 3. 本次實際驗證

在8258a42內容的文件分支執行，獨立Chromium context、合成任務／GPS／相機／圖磚、真實瀏覽器IDB及下載。沒有操作使用者平常的瀏覽器、沒有向GitHub寫入派工，沒有真實手機硬體。

- Node：`node --test tests/core.test.cjs tests/dispatch-plan.test.cjs tests/land-area.test.cjs`，**3個測試檔通過**。不是宣稱只有／共有3個內部斷言。
- XML converter：`python tests/land_area_converter_test.py`，**8 tests通過**。
- JavaScript：Git追蹤25個JS檔逐一 `node --check`，**25/25通過**。
- 公開派工JSON：**6/6 validate通過**，各檔無重複任務ID。
- 瀏覽器：**18組腳本中16通過、2失敗**，不能稱全面驗收完成。

| 腳本 | 本次結果 | 約耗時 |
|---|---|---:|
| `full_width_camera_qa.py` | 通過 | 7.57 秒 |
| `camera_optics_qa.py` | 通過 | 6.14 秒 |
| `full_frame_live_qa.py` | 通過 | 8.88 秒 |
| `field_photo_flow_qa.py` | 通過 | 9.33 秒 |
| `bulk_photos_qa.py` | 通過 | 4.75 秒 |
| `field_location_qa.py` | 通過 | 2.92 秒 |
| `field_basemap_qa.py` | 通過 | 6.28 秒 |
| `mobile_worker_qa.py` | 通過 | 10.22 秒 |
| `admin_scope_completion_qa.py` | **失敗** | 3.26 秒 |
| `auto_dispatch_qa.py` | 通過 | 4.9 秒 |
| `vendor_manual_qa.py` | **失敗** | 66.89 秒 |
| `admin_history_qa.py` | 通過 | 6.0 秒 |
| `manual_delete_qa.py` | 通過 | 4.75 秒 |
| `parcel_add_qa.py` | 通過 | 3.76 秒 |
| `dispatch_tools_qa.py` | 通過 | 5.24 秒 |
| `land_areas_qa.py` | 通過 | 4.89 秒 |
| `admin_basemap_qa.py` | 通過 | 4.61 秒 |
| `code_kml_qa.py` | 通過 | 2.86 秒 |

`npm test`目前只跑core，**不等於全部上述測試**。舊evidence有Chromium／WebKit報告但未Git追蹤，本次不把它們當相同commit的通過證據；未提交可能含私人案例的原始日誌或圖片。

## 4. 已知問題與可重現步驟

### K-01：管理範圍／完成腳本的舊文案斷言（歷史；本次P0已修復）

- 重現：`PHOTOSHEET_TEST_URL=http://127.0.0.1:8812/ python tests/admin_scope_completion_qa.py`。
- 失敗：腳本預期 `4 筆其他`，現行 `app.js` 顯示 `4 筆隱藏資料` 並說明手動加回。
- 可確認：腳本前一步已見8個儲存任務、4個可見任務；不因此宣稱後續完成／空發布／回滾已由此腳本通過。
- 下一步：依R-06～R-09改成檢查可見集合與隱藏數，不依賴已取代文案，再跑完整後半流程；不要改產品文案迎合舊測試。預期為測試更新，不需順便改正式派工。

### K-02：舊廠商綜合腳本在照片儲存等待逾時（歷史；fixture已修復，原生根因仍待查）

- 重現：`PHOTOSHEET_TEST_URL=http://127.0.0.1:8812/ python tests/vendor_manual_qa.py`。此腳本用Chromium假裝置與瀏覽器地理模擬，包含多個廠商頁／批次／本機入口操作。
- 初次結果：等 `#capture-save` 不隱藏時逾時，exit 1；不能報廠商流程全通過。
- 額外診斷：狀態是「無法取得定位…Timeout expired」，photos陣列為空，畫面仍在照片處理中且有重試儲存指示。這符合「無GPS不產生假成果」的保護，但**未確認根因只在測試或也影響某些真實瀏覽器**。
- 相對證據：full_width_camera、field_photo_flow、camera_optics等以確定GPS回呼驗證均通過；不能據此遮蓋本失敗。
- 下一步：縮小為單廠商＋同來源地理授權／定位fixture，檢查固定Date與原生GPS timestamp／maximumAge互動、前背景多頁、watch與getCurrentPosition；避免把async Promise本身當wait_for_function成功。先證明fixture確實提供有效位置，再判斷是否需修正式相機，之後原腳本與實機都重測。

### K-03：尚未實機驗收與外部服務

- 本次未跑真iPhone Safari／Android Chrome：權限、可見鏡頭、真0.5×、直橫方向、高解析度記憶體、分享／儲存、白板下載、Google導航都待裝置＋瀏覽器版本＋結果紀錄。
- 未重跑原使用者Excel／完整T.zip的端對端與效能；不要把合成KML／工作表當真實原檔驗收。
- 本次未重測外部UAV／NLSC瓦片；已知2026-11-11 UAV目錄可讀但圖磚抽樣503，這是歷史現象，不宣稱現在仍故障或已恢復。合成瓦片可驗證降級，不能證明供應商可用。
- 本次未安裝／執行WebKit；歷史WebKit報告不是iPhone實機證明。

### K-04：穩定的產品限制

本機資料不跨裝置同步，備份不含照片；新現場JPEG不保證EXIF GPS；靜態固定網址非認證；無service worker完整離線啟動；局部UAV非全縣。程式有HubAPI等相容分支不代表Pages有後端注入。原XML／管理備份不能拿來當公開data。這些不是本次要偷偷補上的功能。

### K-05：兩張照片需求的落地界線

早期要求每案至少2張；現場field-camera目前僅在相簿顯示人員張數，沒有每任務最低張數設定、明確2張警示或自動完成。管理用舊camera.js仍有2張建議，不能代替現場功能。後端回傳與完成已另案，是否要補回純本機提示／檢查需後續需求確認，不在文件提交中順便新增。

## 5. 下一步優先順序

1. **P0 驗證基準修復**：獨立提交更新K-01測試及調查K-02，不改斷言求假綠；保存先後結果。若發現產品bug，再按相關ADR與DoD處理。
2. **P1 實機清單**：至少一台iPhone Safari、一台Android Chrome；記錄型號／OS／瀏覽器、HTTPS授權、後置超廣角、滿寬長圖捲動、浮水印位置、連拍、拒絕GPS／重試與容量、分享、白板與導航。
3. **P1 真實資料與圖資**：在本機不公開原檔的前提重跑Excel／地籍大檔及面積、抽樣核對代表點／入口、確認外部影像來源與fallback。
4. **P2 發布治理**：後續每版用規格＋ADR＋交接閉環；來源快照與公開data分開看，避免資料提交被誤稱功能版本；視需要再規劃CI，不宣稱現在已有CI自動驗收。

使用者本次只要求完整文件。本次**不擴大修復應用、補後端、變更派工資料或改CW015**。是否啟動上述功能工作，以後續指令為準。

## 6. 安全接力與回退

```sh
git status --short
git fetch origin main
git log -8 --oneline
# 比對實作差異與資料差異；不得reset/clean掉使用者未提交檔
```

乾淨checkout啟動本機伺服器後，依 [tests/README](../tests/README.md) 設定各suite URL。不要服務含私人備份的工作區上層目錄。測試使用固定日期，但使用者工作與顯示日期採Asia/Taipei。

文書更正用新的docs提交；產品回退只選授權的程式變更，不整包把main/data退回舊月。每次公開JSON提交核對入口、任務ID與欄位／KML引用；Pages完成後比對對應來源。要開始新對話，使用START_HERE與本次目標，不把整份試錯聊天餵回去。

## 原PR #57草稿紀錄：文件作案件主來源（2026-11-23，歷史）

主線基準 `33c3b4e5125ea38be1ddda118ed7bf9d695dedb8`（#56已合併，Pages成功）；本次使用者要求移除管理頁Excel匯入，並詢問既有XML/KML可否回到文件工具。移除管理頁按鈕、file input、事件與excel.js載入；保留ExcelJS以便文件下載，手動新增、原任務、地籍配對與發布保留。沒有修改公開data、照片或六個現場入口。

備份既有features、task.landArea已足以提供KML範圍與逐地號面積證據，無需新格式。使用者在原管理裝置按「下載備份」，再於本機文件工具「地籍圖與圖例→匯入派工地籍」預覽勾選。文件端保留日期、工作項目、徑級與原欄，衝突KML須確認，失效面積拒用，不是即時同步。詳見現行ADR-0025及交換操作。

測試：`node tests/document-task-core.test.cjs`、`node tests/document-task-import-browser.test.cjs`；後者增加管理頁無Excel入口檢查，保留JSON匯入、派工鎖／照片保護、競態、原子回滾及原發布驗證。文件工具另測真正管理頁下載→文件端選擇性帶回三工種XML面積/KML、重匯、ZIP恢復及原欄保護，合成fixture與私人證據不提交。不是手機／相機全套驗收。本節是修改交接，尚未合併部署本次後續PR。


