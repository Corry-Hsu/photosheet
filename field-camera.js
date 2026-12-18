(function(root){
 'use strict';
 const NAME='photosheet-photos.json',KIND='photosheet-photo-export';
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 const id=v=>typeof v==='string'&&v.trim()&&v.length<=200&&!/[\x00-\x1f\x7f]/.test(v);
 const safe=n=>typeof n==='string'&&n.length<512&&!n.startsWith('/')&&!/[\\:\x00-\x1f]/.test(n)&&!n.split('/').some(p=>!p||p==='.'||p==='..');
 const part=(value,max=40)=>Array.from(String(value??'').normalize('NFKC').trim().replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'_').replace(/\s+/g,'_').replace(/^[. _]+|[. _]+$/g,'')).slice(0,max).join('');
 const shortId=value=>part(String(value??'').slice(-32)).slice(-8)||'未知';
 function taskName(task){
  const serial=String(task.serial??'').normalize('NFKC').trim();
  const usable=serial&&!['未編號','未設定','未填'].includes(serial)&&part(serial);
  const label=usable?part(serial):part(task.caseNo)?part('案號'+task.caseNo):'未編號-'+shortId(task.id);
  return (part(task.type,12)||'任務')+'_'+label;
 }
 function jpegName(task,ordinal){
  if(!Number.isSafeInteger(ordinal)||ordinal<1)throw Error('照片張次錯誤');
  return taskName(task)+'_'+String(ordinal).padStart(3,'0')+'.jpg';
 }
 const archiveName=task=>taskName(task)+'_照片.zip';
 function singleName(task,photo){
  const time=typeof photo.capturedAt==='string'?Date.parse(photo.capturedAt):NaN;
  const local=Number.isFinite(time)?new Date(time+8*60*60*1000).toISOString():'';
  const stamp=local?local.slice(0,10).replace(/-/g,'')+'_'+local.slice(11,23).replace(/[:.]/g,''):'照片-'+shortId(photo.id);
  return taskName(task)+'_'+stamp+'.jpg';
 }
 function taskMetadata(task,photo){
  const C=root.PSCore,snapshot=photo.taskSnapshot||task;
  if(snapshot.id!==photo.taskId)throw Error('拍攝任務快照ID不符');
  const resultDate=C.date(snapshot.resultDate);
  if(!resultDate||!['雜草垃圾','砍樹','圍籬'].includes(snapshot.type)||!Array.isArray(snapshot.parcels)||!snapshot.parcels.length||snapshot.parcels.length>1000)throw Error('照片任務成果日期或地籍資料缺漏，請先補齊');
  const parcels=snapshot.parcels.map(p=>({county:C.norm(p.county||'屏東縣'),district:C.norm(p.district),section:C.norm(p.section),sectionCode:C.parcelCode(snapshot,p)||'',lot:C.lot(p.lot)}));
  if(parcels.some(p=>!p.district||!p.section||!p.lot||Object.values(p).some(v=>v.length>200)))throw Error('照片任務地段地號無效');
  const serial=String(snapshot.serial??''),caseNo=String(snapshot.caseNo??'');if(serial.length>500||caseNo.length>500)throw Error('照片任務序號或案號過長');
  return {id:photo.taskId,type:snapshot.type,serial,caseNo,resultDate,parcels};
 }
 async function exportImage(blob){
  const original=new Uint8Array(await blob.arrayBuffer()),sourceSha256=await hash(original);
  let image,url,canvas;
  try{
   if(typeof root.createImageBitmap==='function')image=await root.createImageBitmap(blob,{imageOrientation:'from-image'});
   else{url=URL.createObjectURL(blob);image=new Image();await new Promise((yes,no)=>{image.onload=yes;image.onerror=()=>no(Error('無法解碼匯出照片'));image.src=url})}
   const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
   if(!width||!height)throw Error('無法讀取匯出照片尺寸');
   if(width>=height)return {bytes:original,imageTransform:{rotation:0,sourceSha256,width,height}};
   // The capture module draws portrait stamps clockwise along the left edge.
   // Rotate only the export copy counterclockwise to put that stamp at the bottom.
   canvas=document.createElement('canvas');canvas.width=height;canvas.height=width;
   const x=canvas.getContext('2d');x.translate(0,width);x.rotate(-Math.PI/2);x.drawImage(image,0,0);
   const rotated=await new Promise((yes,no)=>canvas.toBlob(b=>b?yes(b):no(Error('照片轉正失敗')),'image/jpeg',0.93));
   return {bytes:new Uint8Array(await rotated.arrayBuffer()),imageTransform:{rotation:270,sourceSha256,width:height,height:width}};
  }finally{image?.close?.();if(url)URL.revokeObjectURL(url);if(canvas)canvas.width=canvas.height=0}
 }
 // The field camera generates canvas JPEGs without EXIF. Add a little-endian
 // GPS IFD to the export copy so EXIF readers can skip watermark OCR.
 function withGps(jpeg,{latitude,longitude}) {
   if(jpeg[0]!==255||jpeg[1]!==216)throw Error("成果照片格式不是 JPEG");
   const output=new Uint8Array(jpeg.length+138);
   output.set([255,216,255,225,0,136,69,120,105,102,0,0,73,73,42,0]);
   const view=new DataView(output.buffer,12,128);
   const short=(offset,n)=>view.setUint16(offset,n,true);
   const long=(offset,n)=>view.setUint32(offset,n,true);
   function tag(offset,key,type,count,value){
     short(offset,key);short(offset+2,type);long(offset+4,count);long(offset+8,value);
   }
   long(4,8);
   short(8,1);
   tag(10,0x8825,4,1,26);
   short(26,4);
   function coordinate(offset,key,ptr,value,ref){
     tag(offset,key,2,2,ref.charCodeAt(0));
     tag(offset+12,key+1,5,3,ptr);
     const total=Math.round(Math.abs(value)*3600*1000000);
     long(ptr,Math.floor(total/3600000000));long(ptr+4,1);
     long(ptr+8,Math.floor(total/60000000)%60);long(ptr+12,1);
     long(ptr+16,total%60000000);long(ptr+20,1000000);
   }
   coordinate(28,1,80,latitude,latitude<0?"S":"N");
   coordinate(52,3,104,longitude,longitude<0?"W":"E");
   output.set(jpeg.subarray(2),140);
   return output;
 }
 function captureGps(photo) {
  const {latitude,longitude,accuracy,timestamp}=photo.gps||{};
  if(![latitude,longitude,accuracy,timestamp].every(Number.isFinite) ||
     Math.abs(latitude)>90 || Math.abs(longitude)>180 || accuracy<0 ||
     !Number.isFinite(Date.parse(photo.capturedAt)) || Math.abs(timestamp-Date.parse(photo.capturedAt))>120000) return null;
  return {latitude,longitude,accuracy,timestamp};
 }
 // Compare only this task. Never delete or relink local records on a name match.
 async function comparePrevious(task,rows,archives) {
  const prior=new Map(),sources=new Set();
  let ordinal=0;
  for(const archive of archives){
   const bytes=new Uint8Array(await archive.arrayBuffer());
   const files=root.fflate.unzipSync(bytes,{filter:entry=>{
    if(entry.name!==NAME)return false;
    if(entry.originalSize>5*1024*1024 || entry.compression!==0)throw Error("請使用原始 Photosheet ZIP");
    return true;
   }});
   if(!files[NAME])throw Error("找不到原始 ZIP 的照片清單");
   const manifest=JSON.parse(new TextDecoder().decode(files[NAME]));
   if(manifest.kind!==KIND || ![1,2].includes(manifest.schemaVersion) || !Array.isArray(manifest.photos) || !manifest.photos.length)throw Error("照片清單格式不符");
   const ids=new Set();
   for(const p of manifest.photos){
    const number=Number(/_(\d{1,6})\.jpe?g$/i.exec(p.file)?.[1]||0);
    ordinal=Math.max(ordinal,number);
    const source=manifest.schemaVersion===1?p.sha256:p.imageTransform?.sourceSha256;
    if(p.taskId!==task.id || !id(p.photoId) || ids.has(p.photoId) || (prior.has(p.photoId) && prior.get(p.photoId)!==source) || !/^[a-f0-9]{64}$/.test(source))throw Error("任務不符或照片識別有衝突，請核對原 ZIP");
    ids.add(p.photoId);
    prior.set(p.photoId,source);
    sources.add(source);
   }
  }
  const pending=new Set();
  for(const row of rows){
   const source=await hash(await row.blob.arrayBuffer());
   if(row.taskId!==task.id || (prior.has(row.id) ? prior.get(row.id)!==source : sources.has(source)))
    throw Error("照片 ID 與來源內容不一致，請人工核對，已保留原勾選");
   if(!prior.has(row.id))pending.add(row.id);
  }
  return {pending,ordinal};
 }
 async function pack(task,rows,filename=(photo,index)=>jpegName(task,index+1)){
  if(!id(task.id)||!Array.isArray(rows)||!rows.length)throw Error('照片任務ID或照片清單缺漏');
  const files=Object.create(null),photos=[],ids=new Set();
  for(const [i,p]of rows.entries()){
   if(!id(p.id)||p.taskId!==task.id||ids.has(p.id))throw Error('照片來源任務ID不符或照片ID重複');ids.add(p.id);
   const name=filename(p,i);if(!safe(name)||! /\.jpe?g$/i.test(name)||files[name])throw Error('照片檔名不安全或重複');
   const metadata=taskMetadata(task,p),{bytes:jpeg,imageTransform}=await exportImage(p.blob);
   const gps=captureGps(p);
   const bytes=gps?withGps(jpeg,gps):jpeg;
   files[name]=bytes;
   photos.push({...(gps?{gps}:{}),...(Number.isFinite(Date.parse(p.capturedAt))?{capturedAt:p.capturedAt}:{}),file:name,photoId:p.id,taskId:p.taskId,sha256:await hash(bytes),task:metadata,taskSource:p.taskSnapshot?'capture-snapshot':'current-task',imageTransform});
  }
  const manifest=new TextEncoder().encode(JSON.stringify({kind:KIND,schemaVersion:2,photos},null,2));if(manifest.length>5*1024*1024)throw Error('照片任務清單超過5MB，請減少勾選張數');files[NAME]=manifest;return files;
 }
 const api={NAME,KIND,pack,comparePrevious,captureGps,taskName,jpegName,archiveName,singleName,taskMetadata};root.PSPhotoExchange=api;
})(globalThis);
/* Field-only camera. Admin keeps the original camera module and interface. */
(function () {
  "use strict";
  const C = PSCore,
    E = C.esc,
    $ = (s) => document.querySelector(s),
    dialog = $("#dialog");
  let active = null,
    stream = null,
    previewURL = null,
    galleryURLs = [],
    session = 0,
    liveTimer = null,
    liveWatch = null,
    liveResize = null;
  const isVendor = (person) =>
    /^v[123]$/.test(person) || window.HubUser?.role === "vendor";
  const backend = () => !!window.HubAPI;
  const message = (text) => {
    if ($("#capture-status")) $("#capture-status").textContent = text;
  };
  function stopStream() {
    clearInterval(liveTimer);
    liveTimer = null;
    if (liveWatch !== null) navigator.geolocation?.clearWatch?.(liveWatch);
    liveWatch = null;
    liveResize?.disconnect();
    liveResize = null;
    if ($("#live-watermark")) $("#live-watermark").hidden = true;
    if (active) active.drawLive = null;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  function cleanup() {
    session++;
    stopStream();
    active?.pending?.frame?.close?.();
    active = null;
    dialog.classList.remove("camera-mode");
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
  }
  function gps(current = active) {
    const cached = current?.liveGPS;
    const age = cached ? Date.now() - cached.timestamp : Infinity;
    if (cached && Number.isFinite(age) && age >= 0 && age <= 5000)
      return Promise.resolve({ ...cached });
    return new Promise((yes, no) => {
      if (!navigator.geolocation) return no(Error("此瀏覽器不支援定位"));
      navigator.geolocation.getCurrentPosition(
        (p) => {
          const c = p.coords;
          if (
            ![c.latitude, c.longitude, c.accuracy].every(Number.isFinite) ||
            Math.abs(c.latitude) > 90 ||
            Math.abs(c.longitude) > 180 ||
            c.accuracy < 0
          )
            return no(Error("定位資料無效"));
          yes({
            latitude: c.latitude,
            longitude: c.longitude,
            accuracy: c.accuracy,
            timestamp: p.timestamp,
          });
        },
        (e) =>
          no(
            Error(
              "無法取得定位，照片尚未儲存。請允許定位後按「重試儲存」：" +
                e.message,
            ),
          ),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 },
      );
    });
  }
  function blobOf(canvas, quality = 0.95) {
    return new Promise((yes, no) =>
      canvas.toBlob(
        (b) => (b ? yes(b) : no(Error("照片處理失敗"))),
        "image/jpeg",
        quality,
      ),
    );
  }
  async function saveImage(blob, name) {
    const file = new File([blob], name, { type: "image/jpeg" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    saveDownload(blob, name);
  }
  // Store photo bytes rather than Blob objects: WebKit can reject Blob IDB writes
  // with an empty transaction error. Read adapters also accept all legacy photos.
  const localStore = window.Store;
  const originalPut = localStore.put.bind(localStore),
    originalGet = localStore.get.bind(localStore),
    originalAll = localStore.all.bind(localStore),
    originalPhotos = localStore.photosFor.bind(localStore);
  const revive = (row) => {
    if (!row) return row;
    if (row._photoBytes) {
      row.blob = new Blob([row._photoBytes], {
        type: row._photoType || "image/jpeg",
      });
      delete row._photoBytes;
      delete row._photoType;
    }
    if (row._originalBytes) {
      row.original = new Blob([row._originalBytes], {
        type: row._originalType || "image/jpeg",
      });
      delete row._originalBytes;
      delete row._originalType;
    }
    return row;
  };
  async function photoBytes(value) {
    const row = { ...value };
    if (row.blob instanceof Blob) {
      row._photoBytes = await row.blob.arrayBuffer();
      row._photoType = row.blob.type;
      delete row.blob;
    }
    if (row.original instanceof Blob) {
      row._originalBytes = await row.original.arrayBuffer();
      row._originalType = row.original.type;
      delete row.original;
    }
    return row;
  }
  localStore.put = async (store, value) =>
    originalPut(store, store === "photos" ? await photoBytes(value) : value);
  // Keep upload acknowledgements from recreating locally deleted photos.
  localStore.updatePhotoIfPresent = async (record) => {
    const row = await photoBytes(record),
      db = await localStore.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("photos", "readwrite"),
        photos = tx.objectStore("photos");
      const request = photos.get(row.id);
      request.onsuccess = () => {
        if (request.result && request.result.taskId === row.taskId &&
            request.result.assignmentVersion === row.assignmentVersion) photos.put(row);
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error("照片更新取消"));
    });
  };
  localStore.get = async (store, id) => {
    const row = await originalGet(store, id);
    return store === "photos" ? revive(row) : row;
  };
  localStore.all = async (store) => {
    const rows = await originalAll(store);
    return store === "photos" ? rows.map(revive) : rows;
  };
  localStore.photosFor = async (...args) =>
    (await originalPhotos(...args)).map(revive);

  function paintStamp(x, width, height, task, gps, capturedAt) {
    x.save();
    if (height > width) {
      // Portrait: put the virtual landscape bottom along the photo's left long edge.
      x.translate(width, 0);
      x.rotate(Math.PI / 2);
      [width, height] = [height, width];
    }
    paintLongEdgeStamp(x, width, height, task, gps, capturedAt);
    x.restore();
  }
  function paintLongEdgeStamp(x, width, height, task, gps, capturedAt) {
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Taipei",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(capturedAt));
    const lines = [
      C.roc(task.resultDate) + " " + time,
      gps
        ? `GPS ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}  ±${Math.round(gps.accuracy)}m`
        : "GPS 尚未取得定位",
    ];
    let font = Math.max(10, Math.round(width * 0.035));
    x.font = `bold ${font}px Arial`;
    while (lines.some((t) => x.measureText(t).width > width * 0.92) && font > 5)
      x.font = `bold ${--font}px Arial`;
    let line = font * 1.4,
      pad = Math.max(4, width * 0.025),
      box = line * 2 + pad * 2;
    const matrix = x.getTransform(),
      effectScale = Math.hypot(matrix.a, matrix.b);
    x.shadowColor = "rgba(0,0,0,.9)";
    x.shadowBlur = Math.max(2, font * 0.16) * effectScale;
    x.shadowOffsetX = Math.max(1, font * 0.06) * effectScale;
    x.shadowOffsetY = Math.max(1, font * 0.08) * effectScale;
    x.fillStyle = "white";
    x.textBaseline = "top";
    x.textAlign = "center";
    lines.forEach((t, i) =>
      x.fillText(t, width / 2, height - box + pad + i * line),
    );
  }
  async function jpeg(image, task, gps, capturedAt) {
    const canvas = document.createElement("canvas"),
      width = image.videoWidth || image.naturalWidth || image.width,
      height = image.videoHeight || image.naturalHeight || image.height;
    if (!width || !height) throw Error("無法讀取照片尺寸");
    canvas.width = width;
    canvas.height = height;
    const x = canvas.getContext("2d");
    x.drawImage(image, 0, 0);
    paintStamp(x, width, height, task, gps, capturedAt);
    const blob = await new Promise((yes, no) =>
      canvas.toBlob(
        (b) => (b ? yes(b) : no(Error("照片處理失敗"))),
        "image/jpeg",
        0.93,
      ),
    );
    return blob;
  }

  function startLivePreview(token) {
    const current = active,
      video = $("#video"),
      canvas = $("#live-watermark"),
      media = $("#camera-media");
    canvas.hidden = false;
    function draw() {
      if (
        !active ||
        token !== session ||
        current.phase !== "live" ||
        video.hidden ||
        !video.videoWidth
      )
        return;
      const width = video.videoWidth,
        height = video.videoHeight;
      media.style.setProperty("--camera-aspect", width + " / " + height);
      const rect = media.getBoundingClientRect(),
        scale = Math.min(rect.width / width, rect.height / height),
        dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!scale) return;
      const w = width * scale,
        h = height * scale;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      const cw = Math.max(1, Math.round(w * dpr)),
        ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      const x = canvas.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, canvas.width, canvas.height);
      x.scale(canvas.width / width, canvas.height / height);
      const location =
        current.liveGPS && Date.now() - current.liveGPS.timestamp <= 60000
          ? current.liveGPS
          : null;
      paintStamp(
        x,
        width,
        height,
        current.task,
        location,
        new Date().toISOString(),
      );
    }
    const onLocation = (p) => {
      if (!active || token !== session) return;
      const c = p.coords;
      if (
        ![c.latitude, c.longitude, c.accuracy].every(Number.isFinite) ||
        Math.abs(c.latitude) > 90 ||
        Math.abs(c.longitude) > 180 ||
        c.accuracy < 0
      )
        return;
      current.liveGPS = {
        latitude: c.latitude,
        longitude: c.longitude,
        accuracy: c.accuracy,
        timestamp: p.timestamp || Date.now(),
      };
      draw();
    };
    const onError = () => {
      if (active && token === session) {
        current.liveGPS = null;
        draw();
      }
    };
    try {
      if (navigator.geolocation?.watchPosition)
        liveWatch = navigator.geolocation.watchPosition(onLocation, onError, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 20000,
        });
      else
        navigator.geolocation?.getCurrentPosition(onLocation, onError, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 20000,
        });
    } catch (_) {
      onError();
    }
    liveResize = new ResizeObserver(draw);
    liveResize.observe(media);
    video.onresize = draw;
    active.drawLive = draw;
    liveTimer = setInterval(draw, 1000);
    draw();
  }
  async function decodePhoto(blob) {
    if (window.createImageBitmap) {
      try {
        return await createImageBitmap(blob, {
          imageOrientation: "from-image",
        });
      } catch (_) {}
    }
    return new Promise((resolve, reject) => {
      const image = new Image(),
        url = URL.createObjectURL(blob);
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(Error("無法讀取相機照片"));
      };
      image.src = url;
    });
  }
  async function fullFrame(video) {
    const track = stream?.getVideoTracks?.()[0];
    if (track && window.ImageCapture) {
      let frame;
      try {
        const original = await new ImageCapture(track).takePhoto();
        frame = await decodePhoto(original);
        if (frame.width || frame.naturalWidth) return { original, frame };
      } catch (_) {
        frame?.close?.();
      }
    }
    const frame = document.createElement("canvas");
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    frame.getContext("2d").drawImage(video, 0, 0);
    return { original: backend() ? await blobOf(frame, 0.98) : null, frame };
  }
  // Real hardware zoom or an explicitly identified ultra-wide lens; never fake 0.5× by cropping.
  async function cameraTools(token) {
    const currentStream = stream,
      track = currentStream?.getVideoTracks?.()[0];
    let caps = {},
      settings = {},
      cameras = [];
    try {
      caps = track?.getCapabilities?.() || {};
      settings = track?.getSettings?.() || {};
    } catch (_) {}
    try {
      cameras = (
        (await navigator.mediaDevices.enumerateDevices?.()) || []
      ).filter(
        (d) =>
          d.kind === "videoinput" &&
          d.deviceId &&
          !/front|user|facetime|前置|前鏡/i.test(d.label),
      );
    } catch (_) {}
    if (!active || token !== session || stream !== currentStream) return;
    const tools = $("#camera-optics"),
      buttons = $("#camera-zoom-buttons"),
      note = $("#camera-optics-note"),
      select = $("#camera-lens");
    const ultra = (d) =>
      /ultra[\s-]*wide|超廣角|超广角|超広角|0[.,]5\s*[x×]/i.test(
        d?.label || "",
      );
    const currentDevice = settings.deviceId || active.deviceId;
    const current = cameras.find((d) => d.deviceId === currentDevice);
    const wide = cameras.find(ultra);
    const main = cameras.find(
      (d) =>
        !ultra(d) &&
        !/tele|望遠|长焦|長焦/i.test(d.label) &&
        /back|rear|environment|後置|后置|後鏡|主鏡|wide/i.test(d.label),
    );
    const range = caps.zoom;
    const hasZoom =
      !!track?.applyConstraints &&
      Number.isFinite(range?.min) &&
      Number.isFinite(range?.max) &&
      range.min > 0 &&
      range.max >= range.min;
    const base = hasZoom && range.min < 1 ? 1 : ultra(current) ? 0.5 : 1;
    const zoom = Number.isFinite(settings.zoom) ? settings.zoom : 1;
    const actual = base * zoom;
    const nativeValue = (value) => {
      const raw = value / base;
      if (!hasZoom || raw < range.min || raw > range.max) return null;
      const snapped =
        Number.isFinite(range.step) && range.step > 0
          ? range.min + Math.round((raw - range.min) / range.step) * range.step
          : raw;
      return Math.abs(snapped - raw) < 0.001 ? raw : null;
    };
    // Permission reveals physical lens labels. Prefer ultra-wide once per session;
    // explicit user selections and subsequent warm captures must keep their lens.
    if (active.preferWide && active.phase === "live" && !active.busy) {
      const control = active;
      if (wide && wide.deviceId !== currentDevice && !control.wideTried) {
        control.wideTried = true;
        const opened = await startVideo(++session, wide.deviceId);
        if (!opened && active === control) {
          control.preferWide = false;
          await startVideo(++session, currentDevice || control.deviceId);
        }
        return;
      }
      control.preferWide = false;
      const preferredZoom = nativeValue(0.5);
      if (preferredZoom !== null && Math.abs(zoom - preferredZoom) > 0.001) {
        control.busy = true;
        updateSwitches();
        $("#shutter").disabled = true;
        try {
          await track.applyConstraints({ advanced: [{ zoom: preferredZoom }] });
        } catch (_) {
          /* Keep the working rear camera if hardware zoom is rejected. */
        } finally {
          if (active === control && token === session) {
            control.busy = false;
            updateSwitches();
            $("#shutter").disabled = control.phase !== "live";
          }
        }
        if (active === control && token === session) await cameraTools(token);
        return;
      }
    }
    const targetLens = (value) =>
      value === 0.5 && wide && !ultra(current)
        ? wide
        : value === 1 && main && ultra(current)
          ? main
          : null;
    buttons.replaceChildren();
    for (const value of [0.5, 0.75, 1]) {
      const native = nativeValue(value),
        lens = native === null ? targetLens(value) : null;
      const supported = !!lens || native !== null || value === actual;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.zoom = value;
      button.textContent = (value === 0.75 ? "0.75" : value.toFixed(1)) + "×";
      button.disabled = !supported;
      button.setAttribute(
        "aria-pressed",
        String(Math.abs(actual - value) < 0.001),
      );
      if (!supported) button.title = "此瀏覽器未提供此倍率或鏡頭";
      button.onclick = async () => {
        if (
          !active ||
          active.busy ||
          active.phase !== "live" ||
          token !== session
        )
          return;
        if (!lens && (native === null || Math.abs(actual - value) < 0.001))
          return;
        const control = active;
        control.busy = true;
        updateSwitches();
        $("#shutter").disabled = true;
        buttons.querySelectorAll("button").forEach((b) => (b.disabled = true));
        try {
          if (lens) {
            const previous = currentDevice;
            const opened = await startVideo(++session, lens.deviceId);
            if (!opened && active === control && previous) {
              await startVideo(++session, previous);
              if (active === control) {
                $("#camera-optics-note").hidden = false;
                $("#camera-optics-note").textContent =
                  "此鏡頭無法開啟，已回復原鏡頭。";
              }
            }
          } else if (native !== null) {
            await track.applyConstraints({ advanced: [{ zoom: native }] });
            if (active === control && stream === currentStream)
              await cameraTools(token);
          }
        } catch (_) {
          if (active === control && stream === currentStream) {
            await cameraTools(token);
            $("#camera-optics-note").hidden = false;
            $("#camera-optics-note").textContent =
              "此倍率無法套用，已保留目前倍率。";
          }
        } finally {
          if (active === control) {
            control.busy = false;
            updateSwitches();
            $("#shutter").disabled = control.phase !== "live";
          }
        }
      };
      buttons.append(button);
    }
    $("#camera-lens-row").hidden = cameras.length < 2;
    if (cameras.length > 1) {
      select.innerHTML =
        (cameras.some((d) => d.deviceId === currentDevice)
          ? ""
          : '<option value="" disabled selected>目前鏡頭</option>') +
        cameras
          .map(
            (d, i) =>
              `<option value="${E(d.deviceId)}">${E(d.label || "相機 " + (i + 1))}</option>`,
          )
          .join("");
      select.value = currentDevice || "";
      select.onchange = async () => {
        if (!active || active.busy || active.phase !== "live") return;
        const control = active,
          previous = active.deviceId;
        const opened = await startVideo(++session, select.value);
        if (!opened && active === control)
          await startVideo(++session, previous);
      };
    }
    note.textContent = "";
    note.hidden = true;
    tools.hidden = active.phase !== "live";
  }
  async function startVideo(token, deviceId = active?.deviceId) {
    stopStream();
    if (active) active.phase = "starting";
    updateSwitches();
    $("#shutter").disabled = true;
    $("#camera-optics").hidden = true;
    try {
      const obtained = await navigator.mediaDevices.getUserMedia({
        video: {
          ...(deviceId
            ? { deviceId: { exact: deviceId } }
            : { facingMode: { ideal: "environment" } }),
          width: { ideal: 10000 },
          height: { ideal: 10000 },
          resizeMode: { ideal: "none" },
        },
        audio: false,
      });
      if (!active || token !== session) {
        obtained.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = obtained;
      const video = $("#video");
      video.srcObject = stream;
      await video.play();
      if (!active || token !== session) return;
      active.deviceId =
        stream.getVideoTracks?.()[0]?.getSettings?.().deviceId || deviceId;
      active.phase = "live";
      updateSwitches();
      $("#shutter").disabled = !!active.busy;
      $("#camera-restart").hidden = true;
      message("");
      startLivePreview(token);
      void cameraTools(token).catch(() => {});
      return true;
    } catch (e) {
      if (token === session && active) {
        message("無法開啟相機。請允許瀏覽器使用相機後重試：" + e.message);
        $("#camera-restart").hidden = false;
      }
      return false;
    }
  }
  function taskGroup(task, person) {
    return isVendor(person) ? [] : FieldTasks.group(task, person, window.PSApp?.state.tasks || []);
  }
  function taskButtons(tasks, selected) {
    return tasks.map((t, i) =>
      `<button type="button" data-field-task="${i}" aria-pressed="${t.id === selected}"><span>${E(FieldTasks.label(t,tasks))}</span><b data-task-count>…</b></button>`
    ).join("");
  }
  async function refreshCounts(container, person, tasks) {
    if (!container) return;
    const token = Symbol();
    container.countRequest = token;
    const values = await FieldTasks.counts(person, tasks).catch(() => null);
    if (!container.isConnected || container.countRequest !== token) return;
    container.querySelectorAll("[data-task-count]").forEach((badge, i) => {
      badge.textContent = values ? values[i] + " 張" : "—";
    });
  }
  function updateSwitches() {
    if (!active) return;
    const current = active;
    const locked = current.busy || current.pending || !["live","review"].includes(current.phase);
    $("#capture-tasks")?.querySelectorAll("button").forEach((button, i) => {
      button.disabled = !!locked;
      button.setAttribute("aria-pressed", String(current.tasks[i].id === current.task.id));
    });
  }
  function setupSwitches(current) {
    const bar = $("#capture-tasks");
    if (!bar) return;
    bar.innerHTML = taskButtons(current.tasks, current.task.id);
    const pressed = bar.querySelector('[aria-pressed="true"]');
    if (pressed) bar.scrollLeft = pressed.offsetLeft - bar.offsetLeft - 6;
    updateSwitches();
    void refreshCounts(bar, current.person, current.tasks);
    bar.onclick = async event => {
      const button = event.target.closest("button[data-field-task]");
      if (!button || active !== current || current.busy || current.pending ||
          !["live","review"].includes(current.phase)) return;
      const next = current.tasks[Number(button.dataset.fieldTask)];
      if (!next || !taskGroup(current.task, current.person).some(t => t.id === next.id)) return;
      current.task = structuredClone(next);
      updateSwitches();
      if (current.phase === "review") await resumePreview();
      if (active !== current || current.task.id !== next.id) return;
      current.drawLive?.();
      if (current.phase === "live") message("");
    };
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && active) void refreshCounts($("#capture-tasks"), active.person, active.tasks);
  });
  function showReview(blob, saved) {
    if (active.reviewBlob !== blob) {
      if (previewURL) URL.revokeObjectURL(previewURL);
      previewURL = URL.createObjectURL(blob);
      active.reviewBlob = blob;
      $("#capture-preview").src = previewURL;
    }
    $("#capture-preview").hidden = false;
    $("#live-watermark").hidden = true;
    $("#video").hidden = true;
    $("#camera-optics").hidden = true;
    $("#shutter").hidden = true;
    $("#capture-save").hidden = !saved;
    $("#capture-retry-save").hidden = saved;
    $("#capture-mode").textContent = saved
      ? "已儲存的任務照片"
      : "照片尚未儲存";
  }
  async function savePending() {
    const current = active,
      token = session;
    if (!current?.pending || current.busy) return;
    current.busy = true;
    $("#capture-retry-save").disabled = true;
    message("正在取得定位並儲存照片…");
    try {
      const pending = current.pending;
      if (!pending.location) {
        const result = pending.gpsResult
          ? await pending.gpsResult
          : await gps(current).then((location) => ({ location }));
        pending.gpsResult = null;
        if (result.error) throw result.error;
        pending.location = result.location;
      }
      if (active !== current || session !== token) return;
      if (!pending.blob)
        pending.blob = await jpeg(
          pending.frame,
          pending.snapshot,
          pending.location,
          pending.capturedAt,
        );
      if (active !== current || session !== token) return;
      showReview(pending.blob, false);
      message("正在保存照片…");
      const record = {
        id: pending.id,
        person: current.person,
        role: isVendor(current.person) ? "vendor" : "worker",
        taskId: pending.snapshot.id,
        taskSnapshot: pending.snapshot,
        capturedAt: pending.capturedAt,
        timeSource: "web-shutter",
        gps: pending.location,
        ...(backend() && pending.original
          ? { original: pending.original }
          : {}),
        blob: pending.blob,
        savedAt: new Date().toISOString(),
      };
      if (backend()) await Store.savePhoto(record);
      else await Store.put("photos", record);
      if (active !== current || session !== token) return;
      current.record = record;
      void refreshCounts($("#capture-tasks"), current.person, current.tasks);
      pending.frame.close?.();
      current.pending = null;
      showReview(record.blob, true);
      message(
        "已儲存在此裝置。點照片或空白處繼續拍攝；按「儲存照片」可存到手機或分享。" +
          (backend() ? " 正在回傳主機。" : ""),
      );
      if (backend()) document.dispatchEvent(new Event("hub-photo-saved"));
    } catch (e) {
      if (active === current && session === token) {
        message(e?.message || "照片尚未儲存，請確認裝置空間後重試");
        $("#capture-retry-save").hidden = false;
      }
    } finally {
      if (active === current && session === token) {
        current.busy = false;
        updateSwitches();
        $("#capture-retry-save").disabled = false;
      }
    }
  }
  async function capture() {
    const current = active,
      token = session,
      video = $("#video");
    if (
      !current ||
      current.busy ||
      current.phase !== "live" ||
      !video.videoWidth
    )
      return;
    current.busy = true;
    current.phase = "capturing";
    const snapshot = structuredClone(current.task);
    updateSwitches();
    $("#shutter").disabled = true;
    $("#camera-optics").hidden = true;
    message("正在拍攝…");
    const capturedAt = new Date().toISOString();
    const gpsResult = gps(current).then(
      (location) => ({ location }),
      (error) => ({ error }),
    );
    video.pause();
    try {
      const { original, frame } = await fullFrame(video);
      if (active !== current || session !== token) {
        frame.close?.();
        return;
      }
      current.pending = {
        id: crypto.randomUUID(),
        snapshot,
        original,
        frame,
        capturedAt,
        gpsResult,
      };
      current.record = null;
      current.phase = "review";
      current.busy = false;
      $("#shutter").hidden = true;
      $("#capture-mode").textContent = "照片處理中";
      await savePending();
    } catch (e) {
      if (active !== current || session !== token) return;
      current.busy = false;
      current.phase = "live";
      updateSwitches();
      await video.play().catch(() => {});
      message(e?.message || "照片尚未儲存，請重試");
      $("#shutter").disabled = false;
      $("#camera-optics").hidden = false;
    }
  }
  async function resumePreview() {
    const current = active,
      token = session;
    if (!current || current.busy || current.phase !== "review") return;
    if (current.pending || !current.record) {
      message("這張照片尚未儲存，請先按「重試儲存」。");
      return;
    }
    current.record = null;
    current.reviewBlob = null;
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
    $("#capture-preview").hidden = true;
    $("#capture-preview").removeAttribute("src");
    $("#video").hidden = false;
    for (const id of ["#capture-save", "#capture-retry-save"])
      $(id).hidden = true;
    $("#shutter").hidden = false;
    $("#capture-mode").textContent = "現場拍照";
    if (stream?.getVideoTracks?.().some((t) => t.readyState !== "ended")) {
      current.phase = "live";
      await $("#video")
        .play()
        .catch(() => {});
      if (active !== current || token !== session) return;
      $("#shutter").disabled = false;
      $("#camera-optics").hidden = false;
      $("#live-watermark").hidden = false;
      current.drawLive?.();
      message("相機已就緒，點「拍照」拍攝下一張。");
    } else await startVideo(++session);
  }
  function leave() {
    if (active?.pending && !confirm("這張照片尚未儲存，確定離開？")) return;
    const back = active?.back, id = active?.task.id;
    cleanup();
    if (back) back(id);
    else dialog.close();
  }
  async function openCamera(task, person, back) {
    if (!C.date(task.resultDate)) throw Error("請先由管理者補齊成果指定日期");
    cleanup();
    const token = session;
    active = {
      task: structuredClone(task),
      tasks: taskGroup(task, person),
      person,
      back,
      pending: null,
      record: null,
      busy: false,
      phase: "starting",
      preferWide: true,
      wideTried: false,
    };
    dialog.classList.add("camera-mode");
    $("#dialog-title").textContent = "現場拍照";
    $("#dialog-body").innerHTML =
      `<section class="field-camera-shell"><div class="field-camera-top"><header class="field-camera-header"><button id="camera-back">返回任務</button><div><strong id="capture-mode">現場拍照</strong><small>${E(task.parcels.map((p) => p.section + " " + p.lot).join("、"))}</small></div></header>${active.tasks.length ? '<div id="capture-tasks" class="field-task-bar" role="group" aria-label="切換拍攝工種與本機張數"></div>' : ""}<div id="camera-optics" hidden><label id="camera-lens-row" hidden>鏡頭<select id="camera-lens" aria-label="選擇相機鏡頭"></select></label><div id="camera-zoom-buttons" role="group" aria-label="點選相機倍率"><button type="button" data-zoom="0.5" disabled>0.5×</button><button type="button" data-zoom="0.75" disabled>0.75×</button><button type="button" data-zoom="1" disabled>1.0×</button></div><p id="camera-optics-note" role="status" hidden></p></div></div><div id="camera-media" class="field-camera-media"><video id="video" autoplay playsinline muted></video><canvas id="live-watermark" aria-label="浮水印即時預覽" hidden></canvas><img id="capture-preview" alt="本次拍攝的照片" hidden></div><footer class="field-camera-controls"><p id="capture-status" role="status" aria-live="polite">請允許相機及定位。</p><div class="field-camera-buttons"><button id="shutter" aria-label="拍照" disabled></button><button id="camera-restart" hidden>重新開啟相機</button><button id="capture-save" hidden>儲存照片</button><button id="capture-retry-save" hidden>重試儲存</button>${backend() ? '<button id="capture-retry">重試回傳</button>' : ""}</div></footer></section>`;
    if (!dialog.open) dialog.showModal();
    setupSwitches(active);
    $("#camera-back").onclick = leave;
    $("#shutter").onclick = capture;
    $("#camera-restart").onclick = () => startVideo(++session);
    $("#capture-save").onclick = () => {
      if (active?.record)
        saveImage(active.record.blob, PSPhotoExchange.singleName(active.record.taskSnapshot, active.record)).catch(
          (e) => message(e?.message || "照片尚未儲存，請確認裝置空間後重試"),
        );
    };
    $("#capture-retry-save").onclick = savePending;
    $(".field-camera-shell").onclick = (e) => {
      if (e.defaultPrevented || e.target.closest("button,a,input,select,label"))
        return;
      void resumePreview();
    };
    $("#capture-preview").onload = () => {
      const img = $("#capture-preview");
      if (active?.phase === "review" && img.naturalWidth && img.naturalHeight)
        $("#camera-media").style.setProperty(
          "--camera-aspect",
          img.naturalWidth + " / " + img.naturalHeight,
        );
    };
    $("#capture-preview").tabIndex = 0;
    $("#capture-preview").setAttribute(
      "aria-label",
      "點選照片返回取景，繼續拍攝下一張",
    );
    $("#capture-preview").onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        void resumePreview();
      }
    };
    if ($("#capture-retry"))
      $("#capture-retry").onclick = () =>
        HubSync.sync().catch((e) =>
          message(e?.message || "照片尚未儲存，請確認裝置空間後重試"),
        );
    await startVideo(token);
  }
  async function viewImage(source, name = "任務照片.jpg") {
    const viewer = document.createElement("dialog");
    viewer.className = "field-image-dialog";
    const owned = source instanceof Blob,
      url = owned ? URL.createObjectURL(source) : source;
    viewer.innerHTML = `<div class="field-image-shell"><button class="field-image-close">返回</button><img src="${E(url)}" alt="含日期、時間及GPS的任務照片"><button class="field-image-save">儲存照片</button><p class="field-image-status" role="status"></p></div>`;
    document.body.append(viewer);
    viewer.showModal();
    viewer.querySelector(".field-image-close").onclick = () => viewer.close();
    viewer.querySelector(".field-image-save").onclick = async () => {
      try {
        let blob = source;
        if (!owned) {
          const response = await fetch(source);
          if (!response.ok) throw Error("無法讀取照片，請確認網路");
          blob = await response.blob();
        }
        await saveImage(blob, name);
      } catch (e) {
        viewer.querySelector(".field-image-status").textContent = e.message;
      }
    };
    viewer.addEventListener(
      "close",
      () => {
        if (owned) URL.revokeObjectURL(url);
        viewer.remove();
      },
      { once: true },
    );
  }
  async function photoZip(task, rows, offset = 0) {
    const files = await PSPhotoExchange.pack(task, rows, (_, i) => PSPhotoExchange.jpegName(task, offset + i + 1));
    // JPEGs are already compressed. Store them losslessly in a standard ZIP.
    return new File(
      [fflate.zipSync(files, { level: 0 })],
      offset ? PSPhotoExchange.taskName(task) + "_補拍_" + (offset + 1) + ".zip" : PSPhotoExchange.archiveName(task),
      { type: "application/zip" },
    );
  }
  async function gallery(task, person, el, openDetail) {
    const tasks = taskGroup(task, person);
    const targets = tasks.filter(t => t.type !== task.type);
    galleryURLs.forEach((url) => URL.revokeObjectURL(url));
    galleryURLs = [];
    const rows = (await Store.photosFor(person, task.id)).sort((a, b) =>
      a.savedAt.localeCompare(b.savedAt),
    );
    if (!el.isConnected) return;
    el.innerHTML = `<h3>任務照片${isVendor(person) ? "" : " " + rows.length + " 張"}</h3><p>${backend() ? "照片先保存在手機，再回傳主機。刪除此裝置照片不會刪除主機回傳紀錄。" : "照片保存在此裝置；ZIP 含浮水印與可用的 GPS 座標，請只分享給指定人員。"}</p><div class="field-photo-toolbar" ${rows.length ? "" : "hidden"}><label class="field-photo-select-all"><input type="checkbox" data-photos-all>全選</label><span data-photos-count aria-live="polite">已選 0 張</span><button data-photos-compare>比對舊 ZIP，僅勾新增</button><input type="file" data-previous-zip accept=".zip" multiple hidden><button data-photos-export disabled>打包勾選照片 ZIP</button><button data-photos-delete disabled>刪除勾選照片</button></div><div class="field-photo-zip" data-photos-zip hidden><a class="button" data-photos-download download>下載 ZIP</a><button data-photos-share hidden>分享 ZIP</button></div><p class="field-photo-status" data-photos-status role="status" aria-live="polite"></p><div class="photos">${
      rows
        .map((p, index) => {
          const url = URL.createObjectURL(p.blob);
          galleryURLs.push(url);
          return `<article class="photo"><label class="field-photo-pick"><input type="checkbox" data-photo-select="${E(p.id)}">選取照片 ${index + 1}</label><button class="field-photo-thumb" data-photo-view="${E(p.id)}" aria-label="查看照片 ${index + 1}"><img src="${url}" alt="含日期時間與座標的照片"></button><p>${E(new Date(p.capturedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }))}${backend() ? " · " + (p.uploaded ? "已回傳" : "待回傳") : ""}</p></article>`;
        })
        .join("") || "<p>尚未拍攝照片</p>"
    }</div>`;
    if (tasks.length > 1 && openDetail) {
      const bar = document.createElement("div");
      bar.className = "field-task-bar";
      bar.setAttribute("aria-label", "切換任務相簿");
      bar.setAttribute("role", "group");
      bar.innerHTML = taskButtons(tasks, task.id);
      el.querySelector("h3").after(bar);
      void refreshCounts(bar, person, tasks);
      bar.onclick = e => {
        const button = e.target.closest("[data-field-task]");
        if (!button || busy) return;
        const next = tasks[Number(button.dataset.fieldTask)];
        if (next.id !== task.id) openDetail(next.id);
      };
    }
    const checks = [...el.querySelectorAll("[data-photo-select]")],
      all = el.querySelector("[data-photos-all]"),
      count = el.querySelector("[data-photos-count]"),
      exportButton = el.querySelector("[data-photos-export]"),
      deleteButton = el.querySelector("[data-photos-delete]"),
      ready = el.querySelector("[data-photos-zip]"),
      download = el.querySelector("[data-photos-download]"),
      share = el.querySelector("[data-photos-share]"),
      status = el.querySelector("[data-photos-status]");
    let busy = false,
      archive = null,
      archiveURL = null;
    let change, destination;
    if (targets.length && rows.length) {
      const form = document.createElement("div");
      form.className = "field-photo-change";
      form.innerHTML = `<select aria-label="更正照片的目標工種" data-photo-destination>
        <option value="">選擇要移到的工種</option>
        ${targets.map((t,i) => `<option value="${i}">${E(FieldTasks.label(t,tasks))}</option>`).join("")}
        </select><button type="button" data-photos-move>更正工種</button>`;
      el.querySelector(".field-photo-toolbar").after(form);
      change = form.querySelector("button");
      destination = form.querySelector("select");
      destination.onchange = () => update();
      change.onclick = async () => {
        const chosen = selected();
        const target = targets[destination.value];
        if (busy || !target || !chosen.length || !confirm(
          `將 ${chosen.length} 張照片從「${FieldTasks.label(task,tasks)}」移到「${FieldTasks.label(target,tasks)}」？\n成果日期 ${task.resultDate}，保留原照片與 GPS。先前下載的 ZIP 不會更新。`
        )) return;
        busy = true;
        clearArchive();
        update();
        try {
          await FieldTasks.move(person, task, target, chosen);
        } catch (error) {
          busy = false;
          update();
          status.textContent = "更正失敗，未移動照片。" + error.message;
          return;
        }
        if (!el.isConnected) return;
        try {
          await gallery(task, person, el, openDetail);
          const note = el.querySelector("[data-photos-status]");
          if (note) note.textContent = `已移動 ${chosen.length} 張至${FieldTasks.label(target,tasks)}，請切換相簿重新打包。`;
        } catch {
          el.textContent = "更正已完成，請重新開啟任務查看相簿。";
        }
      };
    }
    const selected = () => {
      const ids = new Set(
        checks.filter((c) => c.checked).map((c) => c.dataset.photoSelect),
      );
      return rows.filter((p) => ids.has(p.id));
    };
    function update() {
      const size = selected().length;
      if (change) {
        destination.disabled = busy;
        change.disabled = busy || !size || destination.value === "";
        change.textContent = size ? `更正工種（${size} 張）` : "更正工種";
      }
      count.textContent = `已選 ${size} 張`;
      all.checked = size > 0 && size === checks.length;
      all.indeterminate = size > 0 && size < checks.length;
      all.disabled = compare.disabled = busy;
      checks.forEach((c) => {
        c.disabled = busy;
        c.closest(".photo").classList.toggle("field-photo-selected", c.checked);
      });
      exportButton.disabled = deleteButton.disabled = busy || size === 0;
      share.disabled = busy;
    }
    function clearArchive() {
      if (archiveURL) URL.revokeObjectURL(archiveURL);
      archiveURL = archive = null;
      download.removeAttribute("href");
      ready.hidden = true;
      status.textContent = "";
    }
    let offset = 0;
    const compare = el.querySelector("[data-photos-compare]");
    const previous = el.querySelector("[data-previous-zip]");
    compare.onclick = () => previous.click();
    previous.onchange = async () => {
      const archives = [...previous.files];
      previous.value = "";
      if (!archives.length || busy) return;
      busy = true;
      update();
      try {
        if (archives.some(file => file.size > 512 * 1024 * 1024)) throw Error("ZIP 超過 512 MB，請改用較小批次");
        const {pending, ordinal} = await PSPhotoExchange.comparePrevious(task, rows, archives);
        offset = ordinal;
        clearArchive();
        checks.forEach(c => c.checked = pending.has(c.dataset.photoSelect));
        status.textContent = `舊清單相符 ${rows.length-pending.size} 張，已勾選新增 ${pending.size} 張。請確認舊檔已匯入編排器。`;
      } catch (error) {
        status.textContent = "比對失敗，" + error.message;
      } finally {
        busy = false;
        update();
      }
    };
    all.onchange = () => {
      offset = 0;
      checks.forEach((c) => (c.checked = all.checked));
      clearArchive();
      update();
    };
    checks.forEach(
      (c) =>
        (c.onchange = () => {
          clearArchive();
          update();
        }),
    );
    el.querySelectorAll("[data-photo-view]").forEach(
      (b) =>
        (b.onclick = () => {
          const p = rows.find((p) => p.id === b.dataset.photoView);
          viewImage(p.blob, PSPhotoExchange.singleName(task, p));
        }),
    );
    // This function calls share before its first await, so the ready button also
    // works on browsers that require a fresh user gesture after ZIP creation.
    async function shareArchive() {
      if (!archive || busy) return;
      busy = true;
      update();
      try {
        await navigator.share({ files: [archive] });
        status.textContent = "ZIP 已交給分享面板；也可再次下載。";
      } catch (e) {
        status.textContent =
          e.name === "AbortError"
            ? "已取消分享；ZIP 仍可下載或再次分享。"
            : "ZIP 已備妥，請按「分享 ZIP」或「下載 ZIP」。";
      } finally {
        busy = false;
        update();
      }
    }
    share.onclick = shareArchive;
    exportButton.onclick = async () => {
      const chosen = selected();
      if (busy || !chosen.length) return;
      clearArchive();
      busy = true;
      update();
      status.textContent = `正在打包 ${chosen.length} 張照片…`;
      try {
        const file = await photoZip(task, chosen, offset);
        if (!el.isConnected) return;
        archive = file;
        archiveURL = URL.createObjectURL(file);
        galleryURLs.push(archiveURL);
        download.href = archiveURL;
        download.download = file.name;
        let canShare = false;
        try {
          canShare =
            !!navigator.share && !!navigator.canShare?.({ files: [file] });
        } catch (_) {}
        ready.hidden = false;
        share.hidden = !canShare;
        status.textContent = `已打包 ${chosen.length} 張含浮水印照片。`;
        busy = false;
        update();
        if (canShare) await shareArchive();
        else download.click();
      } catch (e) {
        status.textContent = "打包失敗，照片仍保留：" + (e.message || e);
      } finally {
        busy = false;
        update();
      }
    };
    deleteButton.onclick = async () => {
      const chosen = selected();
      if (busy || !chosen.length) return;
      const pending = backend() ? chosen.filter((p) => !p.uploaded).length : 0;
      if (
        !confirm(
          `刪除勾選的 ${chosen.length} 張此裝置照片？${pending ? `其中 ${pending} 張尚未回傳，刪除後無法再從此裝置回傳。` : ""}請先確認已儲存或備份。${backend() ? "主機已收到的照片不受影響。" : ""}`,
        )
      )
        return;
      busy = true;
      update();
      status.textContent = "正在刪除勾選照片…";
      try {
        await FieldTasks.remove(chosen);
        if (!el.isConnected) return;
        await gallery(task, person, el, openDetail);
        el.querySelector("[data-photos-status]").textContent =
          `已刪除 ${chosen.length} 張此裝置照片。`;
        if (window.HubSync) HubSync.pending().catch(() => {});
      } catch (e) {
        status.textContent = "刪除失敗，請重試：" + (e.message || e);
      } finally {
        busy = false;
        update();
      }
    };
    update();
  }
  dialog.addEventListener("cancel", (e) => {
    if (active?.pending) {
      e.preventDefault();
      leave();
    }
  });
  dialog.addEventListener("close", cleanup);
  addEventListener("pagehide", cleanup);
  window.FieldCamera = { open: openCamera, gallery, stop: cleanup, viewImage };
})();

