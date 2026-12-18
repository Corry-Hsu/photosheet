/* Static wire format shared by the manager and the six field pages. */
(function (root) {
  "use strict";
  const pick = (obj, keys) => Object.fromEntries(keys.split(" ")
    .filter(k => Object.hasOwn(obj, k) && (obj[k] == null || ["string","number","boolean"].includes(typeof obj[k])))
    .map(k => [k, obj[k]]));
  const parcel = p => pick(p, "county district section sectionCode lot");
  function task(t) {
    const row = pick(t, "id type source row serial caseNo notice resultDate due assignee district section sectionCode vendor sourcePerson area completed reopenedForDispatch");
    row.parcels = t.parcels.map(parcel);
    row.items = t.items.map(i => pick(i, "name quantity unit note"));
    row.navigation = t.navigation ? {
      ...pick(t.navigation, "source confirmed"), point: t.navigation.point.slice(0, 2),
    } : null;
    return row;
  }
  function project(pack) {
    return {
      ...pick(pack, "schemaVersion vendorType batch generatedAt"),
      person: pick(pack.person, "id name"),
      settings: pick(pack.settings, "agency project tender guide contact phone fax contract_deadline fence_terms"),
      tasks: pack.tasks.map(task),
      features: pack.features.map(f => ({
        ...pick(f, "id code lot"), lands: f.lands.map(parcel),
        polygons: f.polygons.map(p => p.map(r => r.map(([x,y]) => [x,y]))),
        bbox: root.PSCore.bbox(f.polygons),
      })),
    };
  }
  function stable(value) {
    return JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  }
  async function revision(pack) {
    const {batch, generatedAt, revision, ...content} = pack;
    const bytes = new TextEncoder().encode(stable(content));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  }
  const navigationKey = t => stable([t.id, t.parcels.map(parcel), t.navigation || null]);
  root.DispatchPublic = { project, revision, navigationKey };
})(globalThis);
