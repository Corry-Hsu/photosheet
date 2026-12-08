# 線上地籍範圍圖庫

管理頁在啟動或任務重繪後，依全部任務的縣市、四碼段代號、地號自動補抓範圍。文件任務匯入、手動新增／修正地號、文件任務交換及備份還原共用render排程。新瀏覽器不需先匯入KML。需先部署本版程式及data/land-geometry；本機產出不表示已上線。

找不到唯一地段或來源沒有該地號時保留任務，不猜測。按「重試線上範圍」重新核對版本；離線可看已儲存範圍，未下載的仍需網路。原KML匯入、單案／多選地圖、導航及面積功能保留。

## 本機轉換

需要Node.js，本次24.22.3；使用庫內sax與core.js parser，無額外GIS套件。從專案根目錄執行：

```powershell
node tools/build-parcel-catalog.cjs --input "F:\T_KML" --output ".local\geometry-review" --county "屏東縣" --reference "data/land-area/catalog.json" --report ".local\geometry-review-report.json" --dry-run
node tools/build-parcel-catalog.cjs --input "F:\T_KML" --output "data/land-geometry" --county "屏東縣" --reference "data/land-area/catalog.json" --report ".local\geometry-build-report.json"
node tools/check-parcel-catalog.cjs data/land-geometry
```

`--county`必填，只有段碼的KML不能從檔名推定縣市。不同縣市應分別轉換並另行審查索引整合，不能混放後指定同一縣市。選用的reference只取公開面積catalog段名，不讀權利人XML。無名稱對照仍可依精確代碼取得。輸出不得與來源重疊，不追蹤symlink，不改來源。只支援未壓縮UTF-8 KML；ZIP／KMZ拒絕輸出，不執行NetworkLink／DTD／外部實體。

每幾何分片預設約1 MiB，可用`--chunk-bytes`調整；單地號不切斷，單檔超過16 MiB拒絕產出。報告區分Placemark、可解析地物、唯一地號、多片段鍵、重複片段、錯誤及排除地物。無效邊界沿用parser排除並記提醒；parse／讀檔／來源改變等錯誤為非0 exit，不發布索引。逐檔hash、原始路徑及詳細錯誤只留忽略的.local，不提交。

## 公開契約

catalog.json含schemaVersion 1、sections及其內容SHA-256版本。每段含縣市、四碼代號、必要段名、筆數及段索引描述；段索引由地號定位分片。描述固定為file、hash、bytes，file只能是SHA-256加.json，不接受任意網址或路徑。分片只含schemaVersion、county、code、features；feature只含county、code、lot、polygons。polygons沿用core.js的MultiPolygon層級及WGS84 [lng,lat]，保留孔洞／多區塊。

真資料5306 KML／172482322 bytes，205294 Placemark（205292可解析）、185135唯一地號、204705去重片段、3821孔洞；587重複片段、14211多片段鍵。2個無效地物排除。掃描只見SECTNO／PARCELNO，敏感詞命中0；另對全部公開檔執行白名單及hash檢查，原始描述、XML、備份不序列化。

輸出890段、1780 hash檔加catalog，119485141 bytes；catalog 243987 bytes，最大幾何分片957756 bytes。版本`3d700ee5efa638048110035691efb631e49546062086010c4594d1bd516a500d`，兩份輸出逐檔相同。正式build 16.648秒，重跑17.731秒，冷讀盤點91.632秒；這些是本機量測，非網路速度承諾。[驗證與機器](verification/online-parcel-catalog.json)。

## 儲存與資料保護

只在管理頁載入，最多4並行、20秒逾時、hash請求去重。catalog每次開頁／重試核對版本，hash檔快取至IndexedDB v3新增geometryCache；state／geo／photos保留。舊版分頁阻擋升級時需關閉舊頁並重載；新版連線回應versionchange。

只將任務要求的地號追加到geo。新ID為county|code:lot，經縣市＋代碼索引相容舊code:lot。本機同鍵保留原ID／多邊形及人工parcelChoices；形狀不同不聯集、不覆蓋。衝突鍵及來源版本存私有geometryCache/conflicts並短提示；需替換時另行人工審查，本版沒有自動替換操作。多邊形排列差異不單獨算衝突。

下載不寫任務。提交前比對即時任務／geo及同一IDB交易讀到的state／geo，變更或刪除取消舊請求；另一分頁寫入會拒絕提交並提示重試。新geo、來源版本與衝突紀錄同交易成功後才更新UI。失敗保留原任務／geo／照片，導航、完成、舊案鎖、加回、人員、面積及未知欄位不由圖庫覆寫。

備份仍含state／已使用geo，不含全部快取。還原取代state＋geo，保留geometryCache與photos；重繪補抓所需範圍。失敗回應不快取成成功。清除網站資料會一併刪除本機資料，應先備份。現場入口不讀圖庫，發布仍僅所需geo子集。

手動KML再次匯入同鍵線上範圍時也保留既有ID／形狀，避免新舊ID造成假歧義；差異提供提醒，不靜默聯集。私人報告不得放來源或公開輸出目錄，路徑檢查包含Windows大小寫與既有symlink解析。

## 更新與發布

1. 重跑至審查目錄，檢查私人報告、來源公開授權、容量與白名單；check-parcel-catalog.cjs第二參數可指定另一份輸出逐檔比較。
2. 新hash檔先備妥、catalog最後更新。轉換器不刪舊檔；至少保留前一公開版本所有hash檔直到已知舊頁不再使用，本版不自動清理。
3. 核對六份派工JSON未改，審查程式／測試／規格／ADR／交接及公開圖庫再提交。禁止含.local、evidence、原KML／XML、備份、照片。
4. 取得發布授權後才合併／推送，核對Pages部署commit，以新瀏覽器檢查版本及真任務抽樣。本次本機授權不含合併／發布，A18待辦。

備份957件／1767地號列，加既有geo後完整配對941件、部分7件、無範圍9件。這不是全資料已完整或實地核界證明。來源授權文件、實機與線上抽樣未驗收；缺漏明細應留私人本機報告。
