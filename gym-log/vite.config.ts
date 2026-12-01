import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({base:'./',plugins:[react()],resolve:{alias:[{find:/^\.\/visuals\.js$/,replacement:new URL('./src/modern-visuals.tsx',import.meta.url).pathname}]}});
