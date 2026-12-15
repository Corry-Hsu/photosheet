# 照片 ZIP 任務識別契約

## 照片 ZIP v2：任務快照、成果日期與轉正（2026-12-15）

現場照片 ZIP 清單升為 schemaVersion=2，逐張提供拍攝 taskSnapshot 的地段地號與成果指定日期 resultDate（白板／日期水印），保留原 taskId、photoId。無快照舊照片才回退目前任務並標 taskSource=current-task。直式匯出 JPEG 副本左轉90°讓左長邊水印轉為下方；橫式維持原 bytes。本機 Blob 不改寫，imageTransform.sourceSha256 記來源、sha256 驗匯出檔，保持完整比例／尺寸、不裁切。單張分享行為不變。

CW015 本機 1.16.0 已接 v1/v2：v2 核對原任務ID、工種、成果日期與完整地籍後歸案，只執行 GPS OCR；缺任務或地籍／日期不符留待核對，人工鎖定保留，GPS 不重新選案。必須從「加入照片／ZIP」直接匯入，散落 JPG 或舊 ZIP 不會憑空取得新欄位；舊版編排器需更新。契約及決策見 [ADR-0028](adr/0028-photo-export-task-metadata.md)。


### v2 必要欄位

每張照片：file、photoId、taskId、sha256、task、taskSource、imageTransform。
task：id、type、serial、caseNo、resultDate（YYYY-MM-DD，成果／白板日期）、parcels（county、district、section、sectionCode、lot）。
taskSource：capture-snapshot 或 current-task。imageTransform：rotation（0或270）、sourceSha256、width、height（匯出像素）。
清單上限5MiB；超過時減少勾選張數。來源快照缺成果日期／合法地籍、快照ID錯案、重複照片或路徑不安全均拒絕匯出。任務快照沒有聯絡人／人員或其他未知任務欄位。

下方v1示例與不重編碼描述保留歷史；v2以本節及ADR-0028為準。JPEG左轉採副本重編碼，不能宣稱無損。照片編排器CW015 1.16.0直接讀多個ZIP，不需解壓後合併JSON。

## 現場可辨識檔名（2026-12-14，本機實作）

例如工種雜草垃圾、序號123：ZIP為`雜草垃圾_123_照片.zip`；選取照片為`雜草垃圾_123_001.jpg`、`雜草垃圾_123_002.jpg`。張次依本次勾選照片的相簿排序從001起，重新勾選可能改變張次，不把張次當原照片ID。

序號缺漏／未編號／未填／未設定時改用`案號…`；連案號也缺才使用`未編號-任務短碼`。保留前導零及序號0，清理路徑或Windows非法字元並限制名稱長度。單張JPEG下載／分享用同一工種／序號前綴，另附臺灣拍攝時間到毫秒；時間無效則用照片短碼。

檔名只供人工辨識；自動配對仍驗證清單的原始ID及hash，kind／schemaVersion與欄位不變。相同工種／序號可屬於不同來源案件，匯入時不能改以檔名辨識。既有本機照片保留，更新頁面後重新匯出即可，不需重拍；使用者已提供的舊ZIP不會被本機程式修改。單張JPEG不附清單。此版尚未推送或部署。

現場相簿「打包勾選照片 ZIP」保留原來的含浮水印 JPEG，在 ZIP 根目錄新增 UTF-8 `photosheet-photos.json`：

```json
{
  "kind": "photosheet-photo-export",
  "schemaVersion": 1,
  "photos": [
    {
      "file": "雜草垃圾_123_001.jpg",
      "photoId": "synthetic-photo",
      "taskId": "synthetic:task",
      "sha256": "實際匯出JPEG的64字元小寫SHA256"
    }
  ]
}
```

範例雜湊是說明字串，執行時必須換成實際計算值。file 精確對應 ZIP 中的 JPEG 檔名；photoId、taskId 取自本機照片記錄的 id、taskId，不從清理後檔名、地號、案號或序號還原。清單順序與原相簿勾選順序相同，不替照片重新編碼。照片所屬 taskId 必須與目前任務相符；重複ID／檔名或不安全路徑會停止輸出，原資料保留。

此格式供獨立照片編排器1.14.0既有消費端使用：先匯入與拍攝任務同來源的管理備份，再加入ZIP；先驗SHA-256再按taskId歸位。缺失／衝突ID留待核對，不改配同地號不同工種。沒有ID的舊照片維持其既有OCR／人工流程。SHA-256不是來源簽章，不同來源重用ID仍須人工核對備份批次。

識別清單只附在現場人員／廠商的批次ZIP；單張JPEG使用相同工種／序號前綴及臺灣拍攝時間，但不夾清單；管理用舊camera.js、公開派工data、派工狀態、拍攝／浮水印、原圖保存與網站部署不變。此PR不安裝照片編排器，也不改其ZIP、OCR或專案快取。

## 維護者驗收與整合

1. `node tests/photo-export-identity.test.cjs`：驗證固定原ID、原JPEG位元組、雜湊、檔名碰撞、錯案／重複／不安全路徑阻擋。
2. 啟動本機靜態預覽，以 `PHOTOSHEET_TEST_URL` 指向它，再執行 `python tests/bulk_photos_qa.py`。Windows須採UTF-8模式並以`PHOTOSHEET_CHROMIUM`指定已安裝Chromium／Edge。既有相簿選取、分享取消／再次手勢、ZIP失敗、原子刪除與重載檢查都保留，新增逐張photoId、taskId與SHA-256核對。
3. 整合前以真手機分別從人員及廠商頁匯出ZIP，確認清單原ID與同來源管理備份相符；在照片編排器驗證同地號跨工種、多地號、同案多張與缺失ID。照片編排器保持獨立，由其維護者處理消費端問題。
4. 此次交付為草稿PR，沒有部署；合併與發布另由維護者依使用者後續授權處理。瀏覽器模擬通過不等於iPhone Safari／LINE實機已通過。

## Photosheet 端接續（2026-12-11）

本機重新執行契約及相簿瀏覽器測試通過；六個現場HTML的field-camera.js版本更新為field-photo-task-id-20261211，避免後續發布仍沿用舊快取URL。沒有改動派工JSON、原JPEG、照片ID或taskId；這項接續尚未推送、合併或部署。

實機請在可載入本PR版本的HTTPS測試網址進行，先確認入口已讀新腳本，勿在仍為舊版的正式站誤判功能：

- Android／Chrome及iPhone／Safari各測人員與廠商入口，勾選一張、部分、全部，下載ZIP並保留原檔；分享取消後照片仍在，再按「分享ZIP」可重試。
- iPhone選LINE傳送ZIP，接收端將同一ZIP另存後檢查photosheet-photos.json仍在，逐JPEG的SHA-256均符合；不要以LINE相簿逐張傳送代替ZIP原檔驗收。
- 使用同來源的管理備份在獨立編排器測同地號不同工種、同案多張、多地號與缺失ID。核對是原taskId歸位，不能按檔名猜配或覆寫不相符案件。
- 紀錄裝置／OS／瀏覽器／LINE版本、測試網址與commit、入口、操作、通過／失敗；私有照片、備份、原ZIP及傳檔證據留本機，不提交Git。

目前未連接真手機或LINE，以上仍是待執行項目；桌面Edge及分享shim只驗證程式流程。若手機不支援ZIP分享，下載ZIP後以檔案附件轉交，另記此限制。
