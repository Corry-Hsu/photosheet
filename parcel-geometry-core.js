/* Public geometry contract; shared by the converter and manager. */
(function(root) {
  'use strict';
  const C = root.PSCore || require('./core.js');
  const key = f => C.norm(f.county) + '|' + C.sectionCode(f.code) + '|' + C.lot(f.lot);
  function geometry(polygons) {
    if (!Array.isArray(polygons) || !polygons.length) throw Error('缺少地籍面');
    for (const poly of polygons) {
      if (!Array.isArray(poly) || !poly.length) throw Error('無效地籍面');
      for (const ring of poly) {
        if (!Array.isArray(ring) || ring.length < 4 || ring.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) || JSON.stringify(ring[0]) !== JSON.stringify(ring.at(-1))) throw Error('無效WGS84邊界');
      }
    }
    return polygons;
  }
  function feature(f, county, code) {
    if (!f || f.county !== county || f.code !== code || C.lot(f.lot) !== f.lot || !f.lot) throw Error('地籍鍵錯誤');
    const polygons = geometry(f.polygons);
    return {id: county + '|' + code + ':' + f.lot, county, code, lot: f.lot, polygons, bbox:C.bbox(polygons), lands:[]};
  }
  function sections(c) {
    if (c?.schemaVersion !== 1 || !/^[a-f0-9]{64}$/.test(c.version) || !Array.isArray(c.sections) || c.sections.length > 10000) throw Error('地籍圖庫索引格式錯誤');
    const seen = new Set();
    for (const s of c.sections) {
      if (!s || !s.county || C.norm(s.county) !== s.county || !s.code || C.sectionCode(s.code) !== s.code || seen.has(s.county+'|'+s.code)) throw Error('圖庫地段重複或無效');
      descriptor(s.index); seen.add(s.county+'|'+s.code);
      if (typeof s.district !== 'string' || typeof s.section !== 'string') throw Error('地段名稱錯誤');
    }
    return c.sections;
  }
  function descriptor(d) {
    if (!d || !/^[a-f0-9]{64}$/.test(d.hash) || d.file !== d.hash+'.json' || !Number.isSafeInteger(d.bytes) || d.bytes < 1 || d.bytes > 16*1024*1024) throw Error('圖庫檔案路徑或容量錯誤');
    return d;
  }
  function requests(tasks, entries, reference = []) {
    const catalog = C.sectionCatalog(tasks, new Map(), [...reference,...entries]);
    const wanted = new Map();
    for (const t of tasks) for (const p of t.parcels || []) {
      const code = C.parcelCode(t,p,catalog), county=C.norm(p.county || '屏東縣');
      const s=entries.find(s=>s.county===county && s.code===code);
      // An explicit code disagreeing with the authoritative name is unsafe.
      const official=catalog.authoritative.get(C.sectionKey(p));
      if (!s || (official && (official.size!==1 || !official.has(code)))) continue;
      if (p.district && s.district && C.norm(p.district)!==C.norm(s.district)) continue;
      if (p.section && s.section && C.norm(p.section)!==C.norm(s.section)) continue;
      const lot=C.lot(p.lot); if (!lot) continue;
      if (!wanted.has(county+'|'+code)) wanted.set(county+'|'+code,{section:s,lots:new Set()});
      wanted.get(county+'|'+code).lots.add(lot);
    }
    return [...wanted.values()];
  }
  function merge(existing, incoming, version) {
    const shape = f => JSON.stringify(f.polygons.map(p=>JSON.stringify(p)).sort());
    const next=existing.slice(), conflicts=[];
    const byKey=new Map();
    for(const f of existing) {
      const counties = new Set((f.lands||[]).map(l=>C.norm(l.county||'屏東縣')));
      if(!counties.size) counties.add(C.norm(f.county||'屏東縣'));
      for(const county of counties) { const k=key({...f,county}); if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(f); }
    }
    for(const f of incoming) {
      const k=key(f), old=byKey.get(k);
      if(old) { if(old.length!==1 || shape(old[0])!==shape(f)) conflicts.push({key:k,version}); continue; }
      const added={...f, geometrySource:{kind:'online-catalog',version}};
      next.push(added);byKey.set(k,[added]);
    }
    return {features:next,conflicts};
  }
  const G={key,geometry,feature,sections,descriptor,requests,merge};
  root.ParcelGeometryCore=G;
  if(typeof module!=='undefined')module.exports=G;
})(typeof self!=='undefined'?self:globalThis);
