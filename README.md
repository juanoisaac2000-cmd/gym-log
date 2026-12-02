# GYM LOG — v1.0 inicial
Aplicación local-first para registrar entrenamiento de fuerza. Interfaz mobile-first, cinco pestañas, modo oscuro y datos exclusivamente en IndexedDB. No requiere cuentas ni servidor de datos. **No está publicada ni validada en un iPhone.**

## Publicar en GitHub Pages (recomendado: compilación moderna)
1. Descomprime este ZIP en una computadora. Crea un repositorio público vacío en GitHub llamado `gym-log`. Sube el contenido de esta carpeta, incluyendo `.github/workflows/pages.yml` (no la carpeta contenedora).
2. En Settings → Pages → Build and deployment, elige **GitHub Actions**. En Actions, ejecuta `Deploy GYM LOG` si no se inicia automáticamente. El workflow instala dependencias, ejecuta pruebas de lógica y compila React + Vite; revisa que se complete correctamente. No se generó un lockfile en este entorno sin npm; tras una instalación exitosa conviene versionar package-lock.json y usar npm ci.
3. Abre la URL HTTPS que GitHub Pages muestra en Settings → Pages desde Safari en el iPhone. Normalmente será `https://TU-USUARIO.github.io/gym-log/`, no una URL activa hasta publicar.
4. Compartir → Añadir a pantalla de inicio → Abrir como app web (si está disponible). Inicia la app desde su icono, espera que termine la primera carga y verifica que pueda abrirse en modo avión. Crea una sesión de prueba y comprueba su persistencia al cerrar/reabrir antes de utilizarla como registro principal.

### Alternativa estática sin instalar dependencias (solo evaluación)
La carpeta `docs/` contiene una compilación generada del mismo código con React 16.0.0 local, IndexedDB nativo, SVG y CSS. Es un fallback de evaluación: React 16.0.0 está obsoleto y no se recomienda para producción. La versión moderna usa React 18, Dexie, Vite, Tailwind, Recharts y Lucide. Para probar la alternativa estática en GitHub Pages, elige `Deploy from a branch` → `main` → `/docs` en Settings → Pages, en lugar de Actions. No uses ambos métodos a la vez. Ambas versiones usan el mismo esquema físico IndexedDB, pero conserva un respaldo JSON antes de cambiar de versión. El almacenamiento está ligado al origen y al contexto de instalación; exporta/restaura si es necesario.

### Desarrollo local (requiere acceso a npm)
```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
```
El Service Worker se genera al ejecutar `npm run build`; no se activa en modo desarrollo. Para servir la alternativa estática sin npm: `python -m http.server 8765 --directory docs`, luego abrir `http://localhost:8765`. No abrir `index.html` directamente desde Files: Service Worker e IndexedDB requieren un origen web adecuado. HTTPS necesario fuera de localhost.

## Funciones
- Dashboard configurable, calendario, métricas de sesiones, volumen, cumplimiento, racha y peso corporal.
- Programas mensuales independientes, semana base y variantes, duplicación de meses/semanas/días, plantillas, descanso, objetivos y descarga manual.
- Catálogo de 171 ejercicios bilingües, búsqueda, filtros, favoritos y personalizados. Instrucciones y músculos secundarios iniciales son generales por grupo, editables.
- Entrenamiento activo persistente, carga anterior por serie, repeticiones, RIR/RPE, tipos, notas, orden, reemplazos, pausa, temporizador basado en marca de tiempo, resumen y edición histórica. No marca automáticamente series.
- Progreso por ejercicio, calendario y mapa muscular esquemático, objetivos de series directas/indirectas, fases y mediciones corporales, fotos locales. El mapa no es una medida de recuperación.
- Recomendaciones heurísticas de doble progresión; no cambian la rutina automáticamente. Volumen de carga externa, kg canónico, Epley para 1–10 reps. Récords derivados del historial. Exportación JSON/CSV, restauración transaccional con versión 1 y validación básica, aviso de respaldos.
- Manifest, iconos, safe areas, precache y actualización cuando todas las ventanas anteriores se cierran. No se fuerza skipWaiting. Los temporizadores/sonidos en segundo plano están sujetos a iOS.

## Datos y privacidad
No se suben entrenamientos o fotos al repositorio ni a servicios externos. GitHub Pages distribuye los archivos de la aplicación; nunca publiques tus respaldos personales. Guarda los JSON en Archivos o en un destino que elijas y protege su acceso: incluyen fotografías y datos personales en texto/base64 sin cifrar. El almacenamiento local no es permanente en sentido absoluto: borrar datos del sitio, desinstalar, pérdida del dispositivo o políticas del sistema pueden provocar pérdida. La solicitud de almacenamiento persistente no es garantía. Verifica que el archivo exportado esté guardado antes de confiar en él. Para transferir datos, instala en el nuevo dispositivo y restaura el JSON desde Perfil. La restauración reemplaza, no fusiona; requiere confirmación.

## Pruebas y limitaciones
- `tests/results.txt`: 12 pruebas Node aprobadas, cubren catálogo, duplicación, semanas, instantáneas, prellenado, unidades, volumen, progresión, récords, exportación/restauración lógica y rechazo de archivos inválidos.
- TypeScript estricto comprobado para modelo, catálogo, validación y adaptador IndexedDB nativo.
- Compilación estática TypeScript/JSX generada; la compilación moderna y chequeo completo de tipos no pudieron ejecutarse: el registro npm no era accesible.
- `tests/browser.py`: prueba de integración Playwright incluida, pero no ejecutada con éxito porque el navegador disponible bloquea las URL locales por política administrativa. No se confirma persistencia real, temporizador, Service Worker offline, exportación desde Safari ni instalación en dispositivo. Ejecutar con el servidor local activo, Chromium/Playwright instalados y sin esa restricción. Puede requerir ajustar selectores. No se afirma conformidad WCAG 2.2 AA.
- El alcance es una primera implementación, no una versión definitiva lista para uso crítico: sesiones, series y perfil se almacenan como documentos relacionados, no como todas las entidades independientes solicitadas; récords se derivan; no hay migración de versiones futuras ni fusión de backups. La escritura guarda instantáneas completas en una transacción, lo que debe optimizarse y probarse para historiales extensos/fotos. Uso recomendado en una sola ventana; no hay control de conflictos entre pestañas. Las etiquetas de algunos controles siguen en inglés y el formato de fecha no es configurable desde UI; no hay desactivación granular de funciones. Los supersets se etiquetan pero no tienen agrupación/ejecución vinculada. El mapa muscular colorea series directas y las demás métricas figuran en texto; análisis comparativo de ciclos, tendencias corporales de todas las medidas, promedios y récords activos requieren ampliación. No hay notificaciones en segundo plano garantizadas. No se incluyen datos históricos inventados.

Fuentes para instalación y límites de almacenamiento:
- https://support.apple.com/guide/iphone/iphea86e5236/ios
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://vite.dev/guide/static-deploy.html
