# ADR-0028：照片 ZIP 攜帶任務地籍、成果日期並轉正匯出副本

狀態：已採用，本機驗證完成；發布狀態見 HANDOFF。日期：2026-12-15。

局部取代 [0026](0026-photo-task-identity.md) 的 schemaVersion=1 與所有 JPEG 必須原位元組輸出；保留 [0027](0027-readable-photo-filenames.md) 的工種／序號命名與原始 ID。使用者要求 Photosheet 匯出的 ZIP 直接提供地段地號、成果（白板）日期，並讓日期、時間、GPS 數字擺正，避免照片編排器再 OCR 白板。

## 決策

- `photosheet-photos.json` 改為 `photosheet-photo-export/schemaVersion:2`。每張保留 `file/photoId/taskId/sha256`，另有 `task:{id,type,serial,caseNo,resultDate,parcels}`、`taskSource`、`imageTransform:{rotation,sourceSha256,width,height}`。
- 任務資料優先取照片記錄的 `taskSnapshot`，以拍攝時成果指定日期 `resultDate` 對應白板／水印；不使用通知日期、實拍時間或重新 OCR 來推測。快照 ID 不符時拒絕。缺快照的舊記錄才使用目前任務，明記 `taskSource:current-task`，消費端提示核對，不能冒稱拍攝快照。
- 只選必要地籍欄位，正規化縣市、鄉鎮、段、段代碼與地號，保留一案多地號。段代碼缺失可空白，不以未知名稱硬猜代碼。不帶人員、聯絡人或整份任務未知欄位。
- 現有拍攝演算法在直式左長邊順時針畫水印，因此 ZIP 直式 JPEG **副本左轉90°**（rotation=270），完整尺寸交換寬高、不裁切、不拉伸，以 JPEG quality .93 重編碼。橫式／正方形水印原已正向，輸出原 bytes（rotation=0），不再轉動。`sourceSha256` 記原本機 JPEG，`sha256` 驗匯出 JPEG；原 IDB Blob、原照片 ID 與 taskId 不變。每次從原 Blob 產生，不累積旋轉。
- 分享仍只傳 files。勾選、排序、ZIP失敗保留及刪除交易保護不變。單張 JPEG 分享暫保留原行為；本次轉正及清單針對 ZIP。
- CW015 1.16.0 接受 v1/v2。v2 驗實際 JPEG hash 與必要 metadata，對照原 taskId、工種、成果日期及完整地段地號後歸案；地籍或日期不符留待核對，GPS 不得另選其他任務。人工配置保持優先。v2 只執行 GPS OCR，不 OCR 白板；GPS 未讀出不改變已核對的任務 ID。v1／舊照片保留原路徑。
- 照片 ZIP 與 CW015 專案 ZIP 契約分開：CW015 專案 schemaVersion 仍1；新增來源 metadata 隨完整專案／快取保存。既有輕量專案依檔名讀取外部旋轉檔案的規則保持。

## 操作與限制

使用新版 Photosheet 重新匯出，再於 CW015「加入照片／ZIP」一次選多個 ZIP。各 ZIP 的清單獨立讀取，無需解壓或人工旋轉。散落 JPG 無法攜帶此清單，仍走舊辨識流程；舊 ZIP 不會自動取得新 metadata。舊版編排器不接受 v2，須先更新為1.16.0。

JPEG 轉正副本會重新壓縮，不宣稱與原 JPEG 位元組相同或無損；原照片保持原樣。未驗手機 Safari／LINE 實機；Image 元素備援解碼以隔離 Edge 模擬驗證，不能冒稱 Safari 已通過。沒有新增上傳 API、後端或雲端 OCR。

## 驗證

- `node tests/photo-export-identity.test.cjs`：原 ID、命名、快照日期優先、必要資料與碰撞／路徑拒絕。
- `node tests/photo-export-metadata-browser.test.cjs`：真 JPEG 轉正尺寸與四色像素、原 Blob／任務不變、橫式 bytes 不變、輸出及來源 hash、Image 備援。
- `tests/bulk_photos_qa.py`、`tests/field_photo_flow_qa.py`：現場人員／廠商相簿、下載／files-only 分享、取消、失敗／重試、刪除與拍攝保護回歸。
- 獨立 CW015 本機測試：實際 Photosheet 合成 ZIP 跨工具匯入、GPS-only 呼叫／零白板、原始 taskId、多地號與成果日期、日期／地籍衝突、人工鎖定、舊 ZIP、快取／完整專案；真本機 OCR 從轉正 JPEG 正確讀出 GPS。私人資料與測試證據均不提交。
