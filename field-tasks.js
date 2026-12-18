/* Local field assignments. No network calls or changes to published tasks. */
(function (root) {
  "use strict";
  const C = root.PSCore;
  const types = ["雜草垃圾", "砍樹", "圍籬"];

  function site(task) {
    if (!task?.parcels?.length || !C.date(task.resultDate) ||
        C.date(task.resultDate) !== task.resultDate) return null;
    const keys = [];
    for (const p of task.parcels) {
      const district = C.norm(p.district), section = C.norm(p.section), lot = C.lot(p.lot);
      if (!district || !section || !lot || (p.sectionCode && !C.sectionCode(p.sectionCode))) return null;
      keys.push(JSON.stringify([C.norm(p.county || "屏東縣"), district, section, C.parcelCode(task, p), lot]));
    }
    return JSON.stringify([task.resultDate, keys.sort()]);
  }

  function group(task, person, tasks) {
    if (!/^p[123]$/.test(person) || task.assignee !== person || task.completed) return [];
    const key = site(task);
    if (!key) return [];
    const matches = tasks.filter(t => t.assignee === person && !t.completed &&
      types.includes(t.type) && t.resultDate === task.resultDate && site(t) === key);
    if (!matches.some(t => t.id === task.id && t.type === task.type)) return [];
    return matches.sort((a, b) => types.indexOf(a.type) - types.indexOf(b.type));
  }

  function label(task, group) {
    const same = group.filter(t => t.type === task.type);
    if (same.length === 1) return task.type;
    const name = t => String(t.caseNo || t.serial || t.id);
    const suffix = same.filter(t => name(t) === name(task)).length > 1 ? task.id : name(task);
    return task.type + " · " + suffix;
  }

  async function counts(person, tasks) {
    const db = await root.Store.open();
    const index = db.transaction("photos").objectStore("photos").index("personTask");
    return Promise.all(tasks.map(t => new Promise((resolve, reject) => {
      const request = index.count([person, t.id]);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    })));
  }

  // Read and write in one transaction. Keep the stored Blob or ArrayBuffer as-is.
  async function changePhotos(rows, destination = null) {
    if (!rows.length || new Set(rows.map(p => p.id)).size !== rows.length)
      throw Error("請重新選取照片");
    const db = await root.Store.open();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("photos", "readwrite");
      const store = tx.objectStore("photos");
      let reason;
      tx.oncomplete = resolve;
      tx.onabort = () => reject(reason || tx.error || Error("照片異動已取消"));
      const abort = err => { reason = err; tx.abort(); };
      try {
        for (const expected of rows) {
          const request = store.get(expected.id);
          request.onsuccess = () => {
            if (reason) return;
            try {
              const photo = request.result;
              if (!photo || photo.person !== expected.person || photo.taskId !== expected.taskId ||
                  photo.savedAt !== expected.savedAt || photo.assignmentVersion !== expected.assignmentVersion)
                throw Error("照片已變更，請重新開啟相簿");
              if (!destination) {
                store.delete(photo.id);
                return;
              }
              const {from, to, person} = destination;
              const snapshot = photo.taskSnapshot;
              if (photo.person !== person || photo.taskId !== from.id || photo.role === "vendor" ||
                  snapshot?.id !== from.id || snapshot.type !== from.type ||
                  snapshot.assignee !== person || site(snapshot) !== site(from))
                throw Error("有照片缺少拍攝快照或日期、地籍與目前任務不符，請取消勾選後重試");
              photo.originalTaskId ??= photo.taskId;
              photo.assignmentVersion = (photo.assignmentVersion || 0) + 1;
              photo.taskId = to.id;
              photo.taskSnapshot = structuredClone(to);
              store.put(photo);
            } catch (error) { abort(error); }
          };
        }
      } catch (error) { abort(error); }
    });
  }

  function move(person, from, to, rows) {
    const choices = group(from, person, root.PSApp.state.tasks);
    const target = choices.find(t => t.id === to.id && t.type === to.type && t.type !== from.type);
    if (!target) throw Error("目標任務已變更，請重新開啟相簿");
    return changePhotos(rows, {person, from, to: target});
  }
  root.FieldTasks = {group, label, counts, move, remove: rows => changePhotos(rows)};
})(globalThis);
