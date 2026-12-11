# 照片 ZIP 任務識別契約

現場相簿「打包勾選照片 ZIP」保留原來的含浮水印 JPEG，在 ZIP 根目錄新增 UTF-8 `photosheet-photos.json`：

```json
{
  "kind": "photosheet-photo-export",
  "schemaVersion": 1,
  "photos": [
    {
      "file": "001_synthetic_task_photo.jpg",
      "photoId": "synthetic-photo",
      "taskId": "synthetic:task",
      "sha256": "實際匯出JPEG的64字元小寫SHA256"
    }
  ]
}
```

範例雜湊是說明字串，執行時必須換成實際計算值。file 精確對應 ZIP 中的 JPEG 檔名；photoId、taskId 取自本機照片記錄的 id、taskId，不從清理後檔名、地號、案號或序號還原。清單順序與原相簿勾選順序相同，不替照片重新編碼。照片所屬 taskId 必須與目前任務相符；重複ID／檔名或不安全路徑會停止輸出，原資料保留。

此格式供獨立照片編排器1.14.0既有消費端使用：先匯入與拍攝任務同來源的管理備份，再加入ZIP；先驗SHA-256再按taskId歸位。缺失／衝突ID留待核對，不改配同地號不同工種。沒有ID的舊照片維持其既有OCR／人工流程。SHA-256不是來源簽章，不同來源重用ID仍須人工核對備份批次。

本變更只涵蓋現場人員／廠商的批次ZIP輸出。單張JPEG分享不夾清單；管理用舊camera.js、公開派工data、派工狀態、拍攝／浮水印、原圖保存與網站部署不變。此PR不安裝照片編排器，也不改其ZIP、OCR或專案快取。

## 維護者驗收與整合

1. `node tests/photo-export-identity.test.cjs`：驗證固定原ID、原JPEG位元組、雜湊、檔名碰撞、錯案／重複／不安全路徑阻擋。
2. 啟動本機靜態預覽，以 `PHOTOSHEET_TEST_URL` 指向它，再執行 `python tests/bulk_photos_qa.py`。Windows須採UTF-8模式並以`PHOTOSHEET_CHROMIUM`指定已安裝Chromium／Edge。既有相簿選取、分享取消／再次手勢、ZIP失敗、原子刪除與重載檢查都保留，新增逐張photoId、taskId與SHA-256核對。
3. 整合前以真手機分別從人員及廠商頁匯出ZIP，確認清單原ID與同來源管理備份相符；在照片編排器驗證同地號跨工種、多地號、同案多張與缺失ID。照片編排器保持獨立，由其維護者處理消費端問題。
4. 此次交付為草稿PR，沒有部署；合併與發布另由維護者依使用者後續授權處理。瀏覽器模擬通過不等於iPhone Safari／LINE實機已通過。
