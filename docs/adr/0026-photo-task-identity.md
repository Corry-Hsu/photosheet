# ADR-0026：照片 ZIP 攜帶原始任務 ID

2026-12-15 [ADR-0028](0028-photo-export-task-metadata.md) 局部取代schemaVersion與所有JPEG不重編碼條款：v2附任務地籍／成果日期，直式匯出副本左轉；原照片及原ID保留。

2026-12-12已由PR #62合併部署（889bbcd）；下列草稿狀態保留原提議歷史。2026-12-14 [ADR-0027](0027-readable-photo-filenames.md)局部取代沿用舊檔名，改以工種／序號顯示；原ID及SHA-256契約不變。

狀態：草稿實作，待 Photosheet 維護者審查整合。日期：2026-12-11。

補充0010、0019；僅將「ZIP只含勾選JPEG」改為「勾選JPEG及對照JSON」。保留0019的files-only分享方式。

照片本機記錄已有 taskId，但安全化檔名不可逆，原ZIP未攜帶對照。決定在photosheet-photos.json保存kind:photosheet-photo-export、schemaVersion:1及photos陣列；每列file、photoId、taskId、sha256。ID沿用照片記錄，不按地號、案號或照片順序重新產生。匯出拒絕當案與照片taskId不符、重複照片ID或檔名。JPEG不重編碼、不讀original欄位、不刪除本機照片。

此格式供獨立照片編排器1.14.0的既有ZIP消費端使用；本PR不安裝或修改編排器。清單及SHA-256只檢查完整性，不認證來源；不同來源重用taskId仍須使用者核對備份批次。無ID舊照片不從檔名猜回原ID。單張JPEG分享不額外夾帶清單。

不引入回傳API、資料庫、OCR或新派工流程。公開data不改；草稿PR不合併、不部署。iPhone Safari／LINE實機回傳仍待驗證。
