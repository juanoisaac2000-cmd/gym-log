/// <reference types="vite/client" />
import React from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './app.js';
import {dexieStore} from './dexie-store.js';
import './tailwind.css';
import './style.css';
createRoot(document.getElementById('root')!).render(<App store={dexieStore}/>);
if(import.meta.env.PROD&&'serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error));
