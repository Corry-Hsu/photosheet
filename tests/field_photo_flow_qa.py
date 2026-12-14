"""Synthetic field UX acceptance; admin DOM and data are separate and unchanged."""
from test_config import ROOT,BASE,CHROMIUM,QA_NOW
from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import json,os,copy,tempfile
engine=os.getenv('PS_TEST_ENGINE','chromium')
fixture=json.loads((ROOT/'tests/fixtures/worker-1.json').read_text())
media_shim='''(()=>{const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;let frame=0;const draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(source,...args){if(source instanceof HTMLVideoElement){const x=canvas.getContext('2d');x.fillStyle=['#337755','#446688','#886644'][frame++%3];x.fillRect(0,0,640,480);source=canvas}return draw.call(this,source,...args)};Object.defineProperty(HTMLVideoElement.prototype,'videoWidth',{get:()=>640});Object.defineProperty(HTMLVideoElement.prototype,'videoHeight',{get:()=>480});HTMLVideoElement.prototype.play=async function(){};Object.defineProperty(HTMLVideoElement.prototype,'srcObject',{configurable:true,get(){return this._fakeStream},set(value){this._fakeStream=value}});Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}});Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok){ok({coords:{latitude:22.628,longitude:120.291,accuracy:8},timestamp:Date.now()})}}})})();'''
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 browser=p.chromium.launch(executable_path=CHROMIUM,args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']) if engine=='chromium' else p.webkit.launch()
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,permissions=['geolocation']+(['camera'] if engine=='chromium' else []),geolocation={'latitude':22.628,'longitude':120.291,'accuracy':8},accept_downloads=True)
 if engine=='webkit':ctx.add_init_script(media_shim)
 # Exercise the initial download fallback deterministically: current Edge may
 # expose native file sharing even when headless. Later cases install explicit
 # success/cancel/failure sharing shims and retain all files-only assertions.
 ctx.add_init_script("Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false})")
 ctx.add_init_script("""window.ImageCapture=undefined;window.failGPS=true;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition(ok,bad){bad({message:'測試定位失敗'});return 1},clearWatch(){},getCurrentPosition(ok,bad){if(failGPS)bad({message:'測試定位失敗'});else ok({coords:{latitude:22.628,longitude:120.291,accuracy:8},timestamp:Date.now()})}}});""");ctx.route('https://tile.openstreetmap.org/**',lambda r:r.abort());ctx.route('**/data/worker-1.json',lambda r:r.fulfill(json=fixture));pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.clock.set_fixed_time(QA_NOW);pg.goto(BASE+'worker-1.html');pg.wait_for_function('PSApp.state.tasks.length>0')
 assert pg.locator('#worker-map-jump').count()==0;assert pg.locator('#worker-filter-toggle').count()==1
 assert pg.locator('#worker-camera').is_disabled();assert pg.locator('#worker-board').count()==0 and pg.locator('#worker-open-task').count()==0 and pg.locator('#pin-mode').count()==0
 pg.locator('.task-content').first.click();pg.wait_for_function('document.querySelector(".map-panel").getBoundingClientRect().top<100',timeout=10000)
 assert not pg.locator('#dialog').evaluate('(d)=>d.open');assert not pg.locator('#worker-camera').is_disabled()
 pg.locator('[data-detail]').first.click();pg.click('#detail-board');pg.wait_for_selector('#doc-print');pg.click('#doc-print');pg.wait_for_selector('.doc-pdf-download');pg.click('#close-dialog')
 pg.click('#worker-camera');pg.wait_for_function('!document.querySelector("#shutter").disabled');ratio=pg.evaluate('document.querySelector("#video").videoWidth/document.querySelector("#video").videoHeight');expected_ratio=ratio
 assert pg.locator('#native').count()==0 and pg.locator('#native-file').count()==0
 for width,height in [(390,844),(844,390)]:
  pg.set_viewport_size({'width':width,'height':height});(ROOT/'evidence/field-photo-flow').mkdir(parents=True,exist_ok=True);pg.screenshot(path=str(ROOT/'evidence/field-photo-flow'/f'{engine}-camera-{width}.png'));bounds=pg.locator('#dialog').bounding_box();assert abs(bounds['x'])<1 and abs(bounds['y'])<1 and abs(bounds['width']-width)<2 and abs(bounds['height']-height)<2,bounds
 pg.set_viewport_size({'width':390,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth');assert pg.locator('#camera-media').bounding_box()['width']<=390
 pg.evaluate('''()=>{window.stamps=[];const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,x,y){if(this.shadowBlur>0&&this.canvas.id!=='live-watermark')stamps.push({text,x,width:this.canvas.width,align:this.textAlign,shadow:this.shadowBlur});return fill.apply(this,arguments)};const real=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);window.failGPS=true;navigator.geolocation.getCurrentPosition=(ok,bad,opts)=>failGPS?bad({message:'測試定位失敗'}):real(ok,bad,opts)}''')
 pg.click('#shutter');pg.wait_for_function('document.querySelector("#capture-status").textContent.includes("定位失敗")');assert pg.locator('#video').is_visible();assert pg.locator('#capture-save').is_hidden();assert pg.evaluate('(async()=>{return (await Store.photosFor("p1",PSApp.state.tasks[0].id)).length})()')==0
 pg.evaluate('failGPS=false');pg.click('#capture-retry-save');pg.wait_for_function('!document.querySelector("#capture-save").hidden');pg.wait_for_function('document.querySelector("#capture-preview").naturalWidth>0')
 assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth');assert pg.locator('#capture-preview').bounding_box()['width']<=390
 assert pg.evaluate('(expectedRatio)=>Math.abs(document.querySelector("#capture-preview").naturalWidth/document.querySelector("#capture-preview").naturalHeight-expectedRatio)<.01',expected_ratio)
 stamps=pg.evaluate('stamps');assert len(stamps)==2 and 'GPS' in stamps[1]['text'] and all(s['align']=='center' and s['x']==s['width']/2 for s in stamps)
 (ROOT/'evidence/field-photo-flow').mkdir(parents=True,exist_ok=True);pg.screenshot(path=str(ROOT/'evidence/field-photo-flow'/f'{engine}-review.png'))
 with pg.expect_download() as download:pg.click('#capture-save')
 assert download.value.suggested_filename.startswith(pg.evaluate('PSApp.state.tasks[0].type+"_"+PSApp.state.tasks[0].serial+"_"'))
 path=Path(tmp)/'saved.jpg';download.value.save_as(str(path))
 with Image.open(path) as im:assert abs(im.width/im.height-expected_ratio)<.01
 # Share the saved JPEG without sending an accompanying title/text/url.
 pg.evaluate('''()=>{
  window.jpegShareMode='success';window.jpegShareCalls=[];
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files.length===1&&files[0].type==='image/jpeg'});
  Object.defineProperty(navigator,'share',{configurable:true,value:async payload=>{
   const file=payload.files[0];jpegShareCalls.push({keys:Object.keys(payload).sort(),count:payload.files.length,name:file.name,type:file.type});
   if(jpegShareMode==='cancel')throw new DOMException('cancel','AbortError');
   if(jpegShareMode==='fail')throw new DOMException('not allowed','NotAllowedError');
   window.jpegSharedBytes=Array.from(new Uint8Array(await file.arrayBuffer()));
  }});
 }''')
 share_downloads=[];pg.on('download',lambda d:share_downloads.append(d.suggested_filename))
 pg.click('#capture-save');pg.wait_for_function('!!window.jpegSharedBytes')
 assert pg.evaluate('jpegShareCalls.at(-1).keys')==['files']
 assert pg.evaluate('jpegShareCalls.every(c=>c.name.startsWith(PSApp.state.tasks[0].type+"_"+PSApp.state.tasks[0].serial+"_"))')
 assert bytes(pg.evaluate('jpegSharedBytes'))==path.read_bytes()
 assert not share_downloads
 pg.evaluate("jpegShareMode='cancel'");pg.click('#capture-save')
 assert len(pg.evaluate('jpegShareCalls'))==2 and not share_downloads
 assert pg.evaluate('async()=> (await Store.photosFor("p1",PSApp.state.tasks[0].id)).length')==1
 pg.evaluate("jpegShareMode='fail'")
 with pg.expect_download() as download:pg.click('#capture-save')
 fallback=Path(tmp)/'fallback.jpg';download.value.save_as(str(fallback));assert fallback.read_bytes()==path.read_bytes()
 pg.evaluate("jpegShareMode='success'")
 pg.click('#capture-preview');pg.wait_for_function('!document.querySelector("#shutter").disabled');pg.wait_for_timeout(1100)
 pg.evaluate("()=>{window.originalPut=Store.put;Store.put=async(store,value)=>{if(store==='photos')throw Error('測試儲存失敗');return originalPut.call(Store,store,value)}}")
 pg.click('#shutter');pg.wait_for_function('document.querySelector("#capture-status").textContent.includes("儲存失敗")');assert pg.locator('#capture-save').is_hidden();assert pg.evaluate('(async()=>{return (await Store.photosFor("p1",PSApp.state.tasks[0].id)).length})()')==1
 pg.evaluate('()=>{Store.put=originalPut}');pg.click('#capture-retry-save');pg.wait_for_function('!document.querySelector("#capture-save").hidden');assert pg.evaluate('(async()=>{return (await Store.photosFor("p1",PSApp.state.tasks[0].id)).length})()')==2
 pg.click('#camera-back');pg.wait_for_selector('[data-photo-select]');assert pg.locator('[data-photo-original]').count()==0;assert '下載浮水印' not in pg.locator('#local-photos').inner_text();assert pg.locator('[data-photo-select]').count()==2
 pg.locator('[data-photo-view]').first.click();pg.wait_for_selector('.field-image-dialog');assert pg.locator('.field-image-dialog img').is_visible()
 before_share=pg.evaluate('jpegShareCalls.length');pg.click('.field-image-save');pg.wait_for_function('(n)=>jpegShareCalls.length===n+1',arg=before_share)
 assert all(c['keys']==['files'] and c['count']==1 and c['type']=='image/jpeg' and c['name'].endswith('.jpg') for c in pg.evaluate('jpegShareCalls'))
 pg.click('.field-image-close')
 pg.click('#detail-camera');pg.wait_for_function('!document.querySelector("#shutter").disabled');pg.click('#camera-back');pg.wait_for_selector('#detail-board');pg.click('#close-dialog')
 # Stored bytes roundtrip, and legacy Blob records remain readable.
 assert pg.evaluate('(async()=>{const rows=await Store.photosFor("p1",PSApp.state.tasks[0].id);const db=await Store.open();const row=await new Promise((resolve,reject)=>{const q=db.transaction("photos").objectStore("photos").get(rows[0].id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});return row._photoBytes instanceof ArrayBuffer&&!row.blob&&rows[0].blob instanceof Blob})()')
 if engine=='chromium':
  assert pg.evaluate('(async()=>{const old={...(await Store.photosFor("p1",PSApp.state.tasks[0].id))[0],id:"legacy-photo-test"};const db=await Store.open();await new Promise((yes,no)=>{const tx=db.transaction("photos","readwrite");tx.objectStore("photos").put(old);tx.oncomplete=yes;tx.onerror=()=>no(tx.error)});const recovered=(await Store.photosFor("p1",PSApp.state.tasks[0].id)).find(p=>p.id===old.id);return recovered.blob instanceof Blob&&recovered.blob.size===old.blob.size})()')
 # Vendor still has navigation and actions, but no redundant type filter.
 vendor=copy.deepcopy(fixture);vendor['person']={'id':'v1','name':'示範廠商'};vendor['vendorType']='雜草垃圾';vendor['tasks']=[{**vendor['tasks'][0],'type':'雜草垃圾'}];ctx.route('**/data/vendor-1.json',lambda r:r.fulfill(json=vendor));vp=ctx.new_page();vp.clock.set_fixed_time(QA_NOW);vp.on('pageerror',lambda e:errors.append(str(e)));vp.goto(BASE+'vendor-1.html');vp.wait_for_function('PSApp.state.tasks.length===1');assert vp.locator('#worker-filter-toggle').count()==0;assert vp.locator('#worker-map-jump').count()==0;vp.locator('.task-content').first.click();assert vp.locator('#worker-board').count()==0;assert not vp.locator('#worker-camera').is_disabled();assert vp.locator('#worker-navigate').get_attribute('href')
 vp.click('#worker-camera');vp.wait_for_function('!document.querySelector("#shutter").disabled');vp.evaluate('failGPS=false');vp.click('#shutter');vp.wait_for_selector('#capture-save:visible');vp.click('#capture-preview');vp.wait_for_selector('#shutter:visible');vp.click('#camera-back');vp.wait_for_selector('[data-photo-select]');assert vp.locator('[data-photo-select]').count()==1
 assert not errors,errors;result={'engine':engine,'task_auto_scroll_preserved':True,'map_camera_and_detail_whiteboard_actions':True,'fullscreen_portrait_landscape':True,'instant_stamped_review':True,'gps_failure_retry_without_retake':True,'storage_failure_keeps_pending_image':True,'save_stamped_jpeg':True,'files_only_jpeg_share_review_and_viewer':True,'jpeg_cancel_keeps_data_failure_downloads_same_bytes':True,'continue_shooting':True,'gallery_inline_viewer_no_original_controls':True,'vendor_filter_removed_person_filter_preserved':True,'errors':errors};out=ROOT/'evidence/field-photo-flow';out.mkdir(exist_ok=True,parents=True);(out/f'{engine}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));pg.screenshot(path=str(out/f'{engine}.png'));print(json.dumps(result,ensure_ascii=False,indent=2));browser.close()
