import Dexie from 'dexie';
import {DB,tables,seed,type Storage} from './storage.js';
import type {State} from './model.js';
const db=new Dexie(DB);db.version(1).stores(Object.fromEntries(tables.map(k=>[k,'id'])));
export const dexieStore:Storage={async load(){const all=await db.transaction('r',tables.map(k=>db.table(k)),()=>Promise.all(tables.map(k=>db.table(k).toArray())));if(!all[0].length)return seed();return Object.fromEntries(tables.map((k,i)=>[k,k==='settings'?all[i][0].value:all[i]])) as unknown as State;},async save(s){await db.transaction('rw',tables.map(k=>db.table(k)),async()=>{for(const k of tables){const t=db.table(k);await t.clear();await t.bulkPut(k==='settings'?[{id:'settings',value:s.settings}]:s[k]);}})}};
