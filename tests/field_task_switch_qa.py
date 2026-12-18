"""Static camera, same-site switching, correction, and ZIP identity with synthetic tasks."""
import json
import tempfile
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_config import ROOT, BASE, CHROMIUM, QA_NOW

fixture = json.loads((ROOT/"tests/fixtures/worker-1.json").read_text(encoding="utf8"))
lots = [dict(county="屏東縣", district="測試鄉", section="示範段", sectionCode="0582", lot=n)
        for n in ("165", "166-1")]

def task(key, kind, parcels=lots, date="2026-10-26"):
    return dict(id=key, serial=key, caseNo="案"+key, type=kind, assignee="p1",
                resultDate=date, notice="2026-09-30", due="", items=[], parcels=parcels)

fixture.update(tasks=[
    task("A","雜草垃圾"), task("B","砍樹",list(reversed(lots))), task("C","圍籬"),
    task("partial","砍樹",lots[:1]), task("date","圍籬",date="2026-10-25"),
    task("code","砍樹",[dict(lots[0],sectionCode="0583"),lots[1]]),
],features=[])
fixture.pop("revision",None)

with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROMIUM, args=[
        "--no-sandbox","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    ctx = browser.new_context(viewport={"width":390,"height":844}, is_mobile=True,
                              permissions=["camera","geolocation"], accept_downloads=True)
    ctx.route("https://**/*",lambda r:r.abort())
    ctx.route("**/data/worker-1.json",lambda r:r.fulfill(json=fixture))
    ctx.add_init_script("""window.failGPS=true;
      Object.defineProperty(navigator,'canShare',{value:()=>false});
      Object.defineProperty(navigator,'geolocation',{value:{
        watchPosition(){return 1},clearWatch(){},
        getCurrentPosition(ok,bad){if(failGPS) bad({message:'模擬定位失敗'});
          else ok({coords:{latitude:22.5,longitude:120.4,accuracy:5},timestamp:Date.now()})}
      }});""")
    pg = ctx.new_page()
    pg.set_default_timeout(12000)
    pg.clock.set_fixed_time(QA_NOW)
    errors = []
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.goto(BASE+"worker-1.html")
    pg.click('[data-detail="A"]')
    pg.click("#detail-camera")
    pg.wait_for_function('document.querySelector("#video")?.videoWidth>0&&!document.querySelector("#shutter").disabled')
    pg.evaluate('window.originalStream=document.querySelector("#video").srcObject')
    bar = pg.locator("#capture-tasks button")
    assert bar.count()==3
    for width,height in [(320,700),(600,320),(844,390),(390,844)]:
        pg.set_viewport_size(dict(width=width,height=height))
        assert pg.evaluate('document.querySelector("#capture-tasks").scrollWidth<=innerWidth')
        gap = pg.evaluate("""()=>document.querySelector('#shutter').getBoundingClientRect().top
            - document.querySelector('#camera-optics').getBoundingClientRect().bottom""")
        assert gap>=64,(width,height,gap)
    (ROOT/"evidence/field-switch").mkdir(parents=True,exist_ok=True)
    pg.screenshot(path=str(ROOT/"evidence/field-switch/camera.png"))
    bar.nth(1).click()
    pg.click("#shutter")
    pg.wait_for_selector("#capture-retry-save:visible")
    assert all(b.is_disabled() for b in bar.all())
    pg.evaluate("failGPS=false")
    pg.click("#capture-retry-save")
    pg.wait_for_function('document.querySelector("#capture-tasks [aria-pressed=true] b").textContent==="1 張"')
    with pg.expect_download() as dl:
        pg.click("#capture-save")
    assert dl.value.suggested_filename.startswith("砍樹_B_")
    bar.nth(0).click()
    pg.click("#shutter")
    pg.wait_for_selector("#capture-save:visible")
    pg.click("#capture-preview")
    pg.click("#shutter")
    pg.wait_for_function('document.querySelector("#capture-tasks [aria-pressed=true] b").textContent==="2 張"')
    assert pg.evaluate('originalStream===document.querySelector("#video").srcObject')
    assert bar.locator("b").all_text_contents()==["2 張","1 張","0 張"]
    pg.click("#camera-back")
    pg.wait_for_selector("[data-photos-all]")
    assert pg.locator("[data-photo-select]").count()==2
    pg.check("[data-photos-all]")
    pg.select_option("[data-photo-destination]","0")
    pg.locator("[data-photos-move]").scroll_into_view_if_needed()
    pg.screenshot(path=str(ROOT/"evidence/field-switch/gallery.png"))
    def move(accept=True):
        pg.once("dialog",lambda d:d.accept() if accept else d.dismiss())
        pg.click("[data-photos-move]")
    signature = """async id => Promise.all((await Store.photosFor("p1",id)).map(async p =>
      [p.id,p.capturedAt,p.gps,Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await p.blob.arrayBuffer())))]))"""
    before = pg.evaluate(signature,"A")
    pg.evaluate("async()=>{window.oldRows=await Store.photosFor('p1','A')}")
    move(False)
    assert pg.evaluate(signature,"A")==before
    pg.evaluate("""() => {window.realPut=IDBObjectStore.prototype.put;let calls=0;
      IDBObjectStore.prototype.put=function(value){
        if(this.name==='photos'&&++calls===2)throw Error('測試寫入失敗');
        return realPut.call(this,value);
      }}""")
    move()
    pg.wait_for_function('document.querySelector("[data-photos-status]").textContent.includes("更正失敗")')
    assert pg.evaluate(signature,"A")==before and len(pg.evaluate(signature,"B"))==1
    pg.evaluate("()=>{IDBObjectStore.prototype.put=realPut}")
    move()
    pg.wait_for_function('document.querySelector("[data-photos-status]").textContent.includes("已移動 2 張")')
    pg.evaluate("async()=>Store.updatePhotoIfPresent(oldRows[0])")
    assert pg.evaluate("""async()=>{
      try { await FieldTasks.remove(oldRows); return false } catch { return true }
    }""")
    assert not pg.evaluate(signature,"A")
    assert all(p in pg.evaluate(signature,"B") for p in before)
    pg.locator("#local-photos [data-field-task]").nth(1).click()
    pg.wait_for_selector("[data-photos-all]")
    assert pg.locator("[data-photo-select]").count()==3
    pg.check("[data-photos-all]")
    with pg.expect_download() as dl:
        pg.click("[data-photos-export]")
    file=Path(temp)/"corrected.zip"
    dl.value.save_as(str(file))
    with zipfile.ZipFile(file) as z:
        rows=json.loads(z.read("photosheet-photos.json"))["photos"]
        assert len(rows)==3 and all(r["taskId"]=="B" and r["task"]["type"]=="砍樹"
            and r["task"]["resultDate"]=="2026-10-26" and r["file"].startswith("砍樹_B_") for r in rows)
    pg.reload()
    pg.click('[data-detail="B"]')
    pg.click("#detail-camera")
    pg.wait_for_function('document.querySelector("#capture-tasks [aria-pressed=true] b")?.textContent==="3 張"')
    pg.click("#camera-back")
    pg.wait_for_selector("[data-photo-select]")
    assert pg.locator("[data-photo-select]").count()==3
    assert not errors,errors
    print("PASS same-site task group, GPS retry lock, live counts, one stream, atomic rollback, correction, ZIP and reload")
    browser.close()
