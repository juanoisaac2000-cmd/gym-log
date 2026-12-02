import { DB, tables, seed } from './storage.js';
export const nativeStore = { async load() { const db = await open(); const tx = db.transaction([...tables], 'readonly'); const all = await Promise.all(tables.map(k => request(tx.objectStore(k).getAll()))); db.close(); if (!all[0].length)
        return seed(); return Object.fromEntries(tables.map((k, i) => [k, k === 'settings' ? all[i][0].value : all[i]])); }, async save(s) { const db = await open(); await new Promise((resolve, reject) => { const tx = db.transaction([...tables], 'readwrite'); tx.oncomplete = () => resolve(); tx.onabort = tx.onerror = () => reject(tx.error || Error('Storage failed')); for (const k of tables) {
        const store = tx.objectStore(k);
        store.clear();
        if (k === 'settings')
            store.put({ id: 'settings', value: s.settings });
        else
            for (const x of s[k])
                store.put(x);
    } }).finally(() => db.close()); } };
function request(r) { return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
function open() { return new Promise((resolve, reject) => { const r = indexedDB.open(DB, 10); r.onupgradeneeded = () => { for (const k of tables)
    if (!r.result.objectStoreNames.contains(k))
        r.result.createObjectStore(k, { keyPath: 'id' }); }; r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); r.onblocked = () => reject(Error('Close other app windows')); }); }
