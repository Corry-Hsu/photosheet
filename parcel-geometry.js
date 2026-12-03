/* Manager-only, bounded lazy catalogue reader. Never writes task records. */
(function() {
  'use strict';
  const G=ParcelGeometryCore,C=PSCore,base=new URL('data/land-geometry/',location.href);
  const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
  function create(options) {
    let last='',timer,serial=0,controller,active=false;
    const pending=new Map(),memory=new Map();
    const snapshot=()=>JSON.stringify([options.state(),options.features()]);
    const status=options.status || (()=>{});
    async function fetchBytes(file,signal,limit) {
      const ctl=new AbortController(),abort=()=>ctl.abort(),timeout=setTimeout(abort,20000);
      signal.addEventListener('abort',abort,{once:true});
      try {
        if(signal.aborted)throw Error('已取消');
        const response=await fetch(new URL(file,base),{signal:ctl.signal,cache:file==='catalog.json'?'no-cache':'default'});
        if(!response.ok)throw Error('圖庫讀取失敗（'+response.status+'）');
        if(Number(response.headers.get('content-length'))>limit)throw Error('圖庫檔案過大');
        const reader=response.body.getReader(),parts=[];let total=0;
        while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw Error('圖庫檔案過大');}parts.push(value);}
        const bytes=new Uint8Array(total);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length;}return bytes;
      }finally{clearTimeout(timeout);signal.removeEventListener('abort',abort);}
    }
    async function artifact(d,signal) {
      G.descriptor(d);
      if(memory.has(d.hash))return memory.get(d.hash);
      if(pending.has(d.hash))return pending.get(d.hash);
      const promise=(async()=>{
        let cached=await Store.get('geometryCache',d.hash),bytes;
        if(cached?.bytes) {
          bytes=new Uint8Array(cached.bytes);
          if(bytes.length!==d.bytes || await digest(bytes)!==d.hash)bytes=null;
        }
        if(!bytes) {
          bytes=await fetchBytes(d.file,signal,d.bytes);
          if(bytes.length!==d.bytes || await digest(bytes)!==d.hash)throw Error('圖庫hash不符');
        }
        const value=JSON.parse(new TextDecoder().decode(bytes));
        if(value?.schemaVersion!==1)throw Error('圖庫schema不符');
        // A failed quota/transaction is visible; it must not become memory success.
        if(!cached || !cached.bytes || cached.bytes.byteLength!==bytes.byteLength || await digest(new Uint8Array(cached.bytes))!==d.hash)await Store.put('geometryCache',{id:d.hash,bytes});
        memory.set(d.hash,value);return value;
      })();
      pending.set(d.hash,promise);
      try{return await promise;}finally{pending.delete(d.hash);}
    }
    async function pool(items,fn) {
      let i=0;const result=[];
      await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(i<items.length){const n=i++;result[n]=await fn(items[n]);}}));return result;
    }
    async function run() {
      const stamp=snapshot();if(stamp===last || !options.state().tasks.length)return;
      last=stamp;controller?.abort();controller=new AbortController();const signal=controller.signal,id=++serial;
      const expectedState=structuredClone(options.state()),expectedGeo=structuredClone(options.features());
      active=true;status('正在取得任務所需地籍範圍…');
      try {
        const raw=JSON.parse(new TextDecoder().decode(await fetchBytes('catalog.json',signal,8*1024*1024)));
        const entries=G.sections(raw);
        if(await digest(new TextEncoder().encode(JSON.stringify(entries)+'\n'))!==raw.version)throw Error('圖庫版本hash不符');
        const wanted=G.requests(expectedState.tasks,entries,expectedState.sectionReference);
        const chunks=new Map(),needs=new Map();
        await pool(wanted,async({section:s,lots})=>{
          const idx=await artifact(s.index,signal);
          if(idx.county!==s.county || idx.code!==s.code || !idx.lots || typeof idx.lots!=='object')throw Error('圖庫地段索引不符');
          for(const lot of lots) {
            const d=Object.hasOwn(idx.lots,lot)?idx.lots[lot]:null;if(!d)continue;
            G.descriptor(d);chunks.set(d.hash,{d,s});
            needs.set(s.county+'|'+s.code+'|'+lot,true);
          }
        });
        const incoming=(await pool([...chunks.values()],async({d,s})=>{
          const chunk=await artifact(d,signal);
          if(chunk.county!==s.county || chunk.code!==s.code || !Array.isArray(chunk.features))throw Error('圖庫地籍分片不符');
          return chunk.features.map(f=>G.feature(f,s.county,s.code)).filter(f=>needs.has(G.key(f)));
        })).flat();
        if(signal.aborted || id!==serial || snapshot()!==stamp)return;
        const merged=G.merge(expectedGeo,incoming,raw.version);
        if(merged.features.length!==expectedGeo.length || merged.conflicts.length) {
          await Store.appendCatalogGeometry(expectedState,expectedGeo,merged.features,()=>id===serial && !signal.aborted && snapshot()===stamp,
            {id:'conflicts',version:raw.version,conflicts:merged.conflicts});
          // No task snapshot is ever assigned back into the live manager.
          last=JSON.stringify([options.state(),merged.features]);
          options.apply(merged.features);
        }
        if(merged.conflicts.length) {
          status('保留 '+merged.conflicts.length+' 筆本機衝突範圍；線上版本未取代。',true);
        } else status('');
        last=snapshot();
      } catch(e) {
        if(!signal.aborted && id===serial) {
          status((e.message||'取得範圍失敗')+'；可重試，既有資料保留。',true);
          controller.abort();
        }
      } finally {
        if(id===serial){active=false;if(snapshot()!==stamp && snapshot()!==last)schedule();}
      }
    }
    function schedule() {
      if(snapshot()===last)return;
      if(active){serial++;controller?.abort();active=false;}
      clearTimeout(timer);timer=setTimeout(run,150);
    }
    function retry(){last='';memory.clear();schedule();}
    return {schedule,retry,cancel(){serial++;controller?.abort();clearTimeout(timer);last='';}};
  }
  window.ParcelGeometry={create};
})();
