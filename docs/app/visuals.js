import React from './react.js';
export function Icon({ name, size = 22 }) { const paths = { home: 'M3 10 12 3l9 7v10h-6v-6H9v6H3z', dumbbell: 'M6 5v14M3 8v8M18 5v14M21 8v8M6 12h12', calendar: 'M4 6h16v15H4zM8 3v6M16 3v6M4 11h16', chart: 'M4 3v17h17M8 15l4-5 4 2 5-7', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-2a8 8 0 0 1 16 0v2', plus: 'M12 5v14M5 12h14', check: 'm5 12 4 4L19 6', clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2', chevron: 'm9 5 7 7-7 7', close: 'm6 6 12 12M6 18 18 6', star: 'm12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z' }; return React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
    React.createElement("path", { d: paths[name] || paths.chevron })); }
export function Graph({ data, label }) { if (!data.length)
    return React.createElement("div", { className: "empty" }, "Sin datos / No data"); const min = Math.min(...data.map(x => x.value)), max = Math.max(...data.map(x => x.value)); const pts = data.map((x, i) => [data.length === 1 ? 160 : 28 + i * 264 / (data.length - 1), 120 - (x.value - min) * 95 / (max - min || 1)]); return React.createElement("div", { className: "graph" },
    React.createElement("svg", { viewBox: "0 0 320 150", role: "img", "aria-label": label },
        React.createElement("path", { d: "M28 25H292M28 72H292M28 120H292", stroke: "var(--line)", strokeDasharray: "4 4" }),
        React.createElement("polyline", { points: pts.map(x => x.join(',')).join(' '), stroke: "var(--accent)", strokeWidth: "3", fill: "none" }),
        pts.map((p, i) => React.createElement("circle", { key: i, cx: p[0], cy: p[1], r: "4", fill: "var(--accent)" },
            React.createElement("title", null,
                data[i].date,
                ": ",
                data[i].value.toFixed(1)))),
        React.createElement("text", { x: "28", y: "15", fill: "var(--muted)", fontSize: "10" }, max.toFixed(1)),
        React.createElement("text", { x: "28", y: "145", fill: "var(--muted)", fontSize: "10" }, data[0].date),
        React.createElement("text", { x: "292", y: "145", textAnchor: "end", fill: "var(--muted)", fontSize: "10" }, data[data.length - 1].date))); }
