/* @ds-bundle: {"format":4,"namespace":"SongNodes","components":[]} */

(function () {
  "use strict";
  var ICONS = {"activity": "<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\"/>", "archive-restore": "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/> <path d=\"M4 8v11a2 2 0 0 0 2 2h2\"/> <path d=\"M20 8v11a2 2 0 0 1-2 2h-2\"/> <path d=\"m9 15 3-3 3 3\"/> <path d=\"M12 12v9\"/>", "archive": "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/> <path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/> <path d=\"M10 12h4\"/>", "arrow-down": "<path d=\"M12 5v14\"/> <path d=\"m19 12-7 7-7-7\"/>", "arrow-up-down": "<path d=\"m21 16-4 4-4-4\"/> <path d=\"M17 20V4\"/> <path d=\"m3 8 4-4 4 4\"/> <path d=\"M7 4v16\"/>", "arrow-up": "<path d=\"m5 12 7-7 7 7\"/> <path d=\"M12 19V5\"/>", "audio-waveform": "<path d=\"M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2\"/>", "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>", "bug": "<path d=\"M12 20v-9\"/> <path d=\"M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z\"/> <path d=\"M14.12 3.88 16 2\"/> <path d=\"M21 21a4 4 0 0 0-3.81-4\"/> <path d=\"M21 5a4 4 0 0 1-3.55 3.97\"/> <path d=\"M22 13h-4\"/> <path d=\"M3 21a4 4 0 0 1 3.81-4\"/> <path d=\"M3 5a4 4 0 0 0 3.55 3.97\"/> <path d=\"M6 13H2\"/> <path d=\"m8 2 1.88 1.88\"/> <path d=\"M9 7.13V6a3 3 0 1 1 6 0v1.13\"/>", "calendar-range": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/> <path d=\"M16 2v3\"/> <path d=\"M3 9h18\"/> <path d=\"M8 2v3\"/> <path d=\"M17 13h-6\"/> <path d=\"M13 17H7\"/> <path d=\"M7 13h.01\"/> <path d=\"M17 17h.01\"/>", "calendar": "<path d=\"M8 2v3\"/> <path d=\"M16 2v3\"/> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/> <path d=\"M3 9h18\"/>", "camera": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/> <circle cx=\"12\" cy=\"13\" r=\"3\"/>", "chart-column": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/> <path d=\"M18 17V9\"/> <path d=\"M13 17V5\"/> <path d=\"M8 17v-3\"/>", "chart-line": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/> <path d=\"m19 9-5 5-4-4-3 3\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>", "chevron-left": "<path d=\"m15 18-6-6 6-6\"/>", "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>", "chevron-up": "<path d=\"m18 15-6-6-6 6\"/>", "circle-alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/> <line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>", "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"m16 9-5.5 5.5L8 12\"/>", "circle-dot": "<circle cx=\"12\" cy=\"12\" r=\"1\"/> <circle cx=\"12\" cy=\"12\" r=\"10\"/>", "circle-help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/> <path d=\"M12 17h.01\"/>", "circle-x": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"m15 9-6 6\"/> <path d=\"m9 9 6 6\"/>", "clipboard-check": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/> <path d=\"m9 14 2 2 4-4\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 6v6l4 2\"/>", "cloud-off": "<path d=\"M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057\"/> <path d=\"M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78\"/> <path d=\"m2 2 20 20\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/> <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "crosshair": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <line x1=\"22\" x2=\"18\" y1=\"12\" y2=\"12\"/> <line x1=\"6\" x2=\"2\" y1=\"12\" y2=\"12\"/> <line x1=\"12\" x2=\"12\" y1=\"6\" y2=\"2\"/> <line x1=\"12\" x2=\"12\" y1=\"22\" y2=\"18\"/>", "database": "<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/> <path d=\"M3 5V19A9 3 0 0 0 21 19V5\"/> <path d=\"M3 12A9 3 0 0 0 21 12\"/>", "disc-3": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M6 12c0-1.7.7-3.2 1.8-4.2\"/> <circle cx=\"12\" cy=\"12\" r=\"2\"/> <path d=\"M18 12c0 1.7-.7 3.2-1.8 4.2\"/>", "download": "<path d=\"M12 15V3\"/> <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/> <path d=\"m7 10 5 5 5-5\"/>", "ellipsis-vertical": "<circle cx=\"12\" cy=\"12\" r=\"1\"/> <circle cx=\"12\" cy=\"5\" r=\"1\"/> <circle cx=\"12\" cy=\"19\" r=\"1\"/>", "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"/> <circle cx=\"19\" cy=\"12\" r=\"1\"/> <circle cx=\"5\" cy=\"12\" r=\"1\"/>", "external-link": "<path d=\"M15 3h6v6\"/> <path d=\"M10 14 21 3\"/> <path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>", "eye-off": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/> <path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/> <path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/> <path d=\"m2 2 20 20\"/>", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/> <circle cx=\"12\" cy=\"12\" r=\"3\"/>", "file-input": "<path d=\"M4 11V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1\"/> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/> <path d=\"M2 15h10\"/> <path d=\"m9 18 3-3-3-3\"/>", "file-json": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/> <path d=\"M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1\"/> <path d=\"M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1\"/>", "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/> <path d=\"M10 9H8\"/> <path d=\"M16 13H8\"/> <path d=\"M16 17H8\"/>", "flag": "<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"/>", "focus": "<circle cx=\"12\" cy=\"12\" r=\"3\"/> <path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/>", "funnel": "<path d=\"M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z\"/>", "gauge": "<path d=\"m12 14 4-4\"/> <path d=\"M3.34 19a10 10 0 1 1 17.32 0\"/>", "git-merge": "<circle cx=\"18\" cy=\"18\" r=\"3\"/> <circle cx=\"6\" cy=\"6\" r=\"3\"/> <path d=\"M6 21V9a9 9 0 0 0 9 9\"/>", "grip-vertical": "<circle cx=\"9\" cy=\"12\" r=\"1\"/> <circle cx=\"9\" cy=\"5\" r=\"1\"/> <circle cx=\"9\" cy=\"19\" r=\"1\"/> <circle cx=\"15\" cy=\"12\" r=\"1\"/> <circle cx=\"15\" cy=\"5\" r=\"1\"/> <circle cx=\"15\" cy=\"19\" r=\"1\"/>", "hash": "<line x1=\"4\" x2=\"20\" y1=\"9\" y2=\"9\"/> <line x1=\"4\" x2=\"20\" y1=\"15\" y2=\"15\"/> <line x1=\"10\" x2=\"8\" y1=\"3\" y2=\"21\"/> <line x1=\"16\" x2=\"14\" y1=\"3\" y2=\"21\"/>", "headphones": "<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\"/>", "history": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/> <path d=\"M3 3v5h5\"/> <path d=\"M12 7v5l4 2\"/>", "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/> <path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/> <circle cx=\"9\" cy=\"9\" r=\"2\"/> <path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>", "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 16v-4\"/> <path d=\"M12 8h.01\"/>", "keyboard": "<path d=\"M10 8h.01\"/> <path d=\"M12 12h.01\"/> <path d=\"M14 8h.01\"/> <path d=\"M16 12h.01\"/> <path d=\"M18 8h.01\"/> <path d=\"M6 8h.01\"/> <path d=\"M7 16h10\"/> <path d=\"M8 12h.01\"/> <rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/>", "layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/> <path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/> <path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>", "layout-grid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/> <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/> <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/> <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>", "library-big": "<rect width=\"8\" height=\"18\" x=\"3\" y=\"3\" rx=\"1\"/> <path d=\"M7 3v18\"/> <path d=\"M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z\"/>", "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/> <path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>", "list-filter": "<path d=\"M2 5h20\"/> <path d=\"M6 12h12\"/> <path d=\"M9 19h6\"/>", "list-music": "<path d=\"M16 5H3\"/> <path d=\"M11 12H3\"/> <path d=\"M11 19H3\"/> <path d=\"M21 16V5\"/> <circle cx=\"18\" cy=\"16\" r=\"3\"/>", "list": "<path d=\"M3 5h.01\"/> <path d=\"M3 12h.01\"/> <path d=\"M3 19h.01\"/> <path d=\"M8 5h13\"/> <path d=\"M8 12h13\"/> <path d=\"M8 19h13\"/>", "locate-fixed": "<line x1=\"2\" x2=\"5\" y1=\"12\" y2=\"12\"/> <line x1=\"19\" x2=\"22\" y1=\"12\" y2=\"12\"/> <line x1=\"12\" x2=\"12\" y1=\"2\" y2=\"5\"/> <line x1=\"12\" x2=\"12\" y1=\"19\" y2=\"22\"/> <circle cx=\"12\" cy=\"12\" r=\"7\"/> <circle cx=\"12\" cy=\"12\" r=\"3\"/>", "lock-open": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/> <path d=\"M7 11V7a5 5 0 0 1 9.9-1\"/>", "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>", "log-out": "<path d=\"m16 17 5-5-5-5\"/> <path d=\"M21 12H9\"/> <path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>", "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/> <circle cx=\"12\" cy=\"10\" r=\"3\"/>", "maximize-2": "<path d=\"M15 3h6v6\"/> <path d=\"m21 3-7 7\"/> <path d=\"m3 21 7-7\"/> <path d=\"M9 21H3v-6\"/>", "menu": "<path d=\"M4 5h16\"/> <path d=\"M4 12h16\"/> <path d=\"M4 19h16\"/>", "minimize-2": "<path d=\"m14 10 7-7\"/> <path d=\"M20 10h-6V4\"/> <path d=\"m3 21 7-7\"/> <path d=\"M4 14h6v6\"/>", "minus": "<path d=\"M5 12h14\"/>", "monitor": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/> <line x1=\"8\" x2=\"16\" y1=\"21\" y2=\"21\"/> <line x1=\"12\" x2=\"12\" y1=\"17\" y2=\"21\"/>", "moon": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>", "music": "<path d=\"M9 18V5l12-2v13\"/> <circle cx=\"6\" cy=\"18\" r=\"3\"/> <circle cx=\"18\" cy=\"16\" r=\"3\"/>", "pause": "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/> <rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/> <path d=\"m15 5 4 4\"/>", "piano": "<path d=\"M10 13v4\"/> <path d=\"M14 13v4\"/> <path d=\"M18 13v4\"/> <path d=\"M2 13h20\"/> <path d=\"M22 11.5A3.5 3.5 0 0018.5 8a3.52 3.52 0 01-3.173-2A7 7 0 002 9v10a2 2 0 002 2h16a2 2 0 002-2z\"/> <path d=\"M6 13v4\"/>", "play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>", "plug": "<path d=\"M12 22v-5\"/> <path d=\"M15 8V2\"/> <path d=\"M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z\"/> <path d=\"M9 8V2\"/>", "plus": "<path d=\"M5 12h14\"/> <path d=\"M12 5v14\"/>", "printer": "<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/> <path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/> <rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>", "radio-tower": "<path d=\"M4.9 16.1C1 12.2 1 5.8 4.9 1.9\"/> <path d=\"M7.8 4.7a6.14 6.14 0 0 0-.8 7.5\"/> <circle cx=\"12\" cy=\"9\" r=\"2\"/> <path d=\"M16.2 4.8c2 2 2.26 5.11.8 7.47\"/> <path d=\"M19.1 1.9a9.96 9.96 0 0 1 0 14.1\"/> <path d=\"M9.5 18h5\"/> <path d=\"m8 22 4-11 4 11\"/>", "redo-2": "<path d=\"m15 14 5-5-5-5\"/> <path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\"/>", "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/> <path d=\"M21 3v5h-5\"/> <path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/> <path d=\"M8 16H3v5\"/>", "rotate-ccw": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/> <path d=\"M3 3v5h5\"/>", "route": "<circle cx=\"6\" cy=\"19\" r=\"3\"/> <path d=\"M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15\"/> <circle cx=\"18\" cy=\"5\" r=\"3\"/>", "save": "<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\"/> <path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\"/> <path d=\"M7 3v4a1 1 0 0 0 1 1h7\"/>", "scan-search": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/> <circle cx=\"12\" cy=\"12\" r=\"3\"/> <path d=\"m16 16-1.9-1.9\"/>", "search": "<path d=\"m21 21-4.34-4.34\"/> <circle cx=\"11\" cy=\"11\" r=\"8\"/>", "server": "<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\"/> <rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\"/> <line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\"/> <line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\"/>", "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/> <circle cx=\"12\" cy=\"12\" r=\"3\"/>", "share-2": "<circle cx=\"18\" cy=\"5\" r=\"3\"/> <circle cx=\"6\" cy=\"12\" r=\"3\"/> <circle cx=\"18\" cy=\"19\" r=\"3\"/> <line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/> <line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>", "shuffle": "<path d=\"m18 14 4 4-4 4\"/> <path d=\"m18 2 4 4-4 4\"/> <path d=\"M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22\"/> <path d=\"M2 6h1.972a4 4 0 0 1 3.6 2.2\"/> <path d=\"M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45\"/>", "skip-forward": "<path d=\"M21 4v16\"/> <path d=\"M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z\"/>", "sliders-horizontal": "<path d=\"M10 5H3\"/> <path d=\"M12 19H3\"/> <path d=\"M14 3v4\"/> <path d=\"M16 17v4\"/> <path d=\"M21 12h-9\"/> <path d=\"M21 19h-5\"/> <path d=\"M21 5h-7\"/> <path d=\"M8 10v4\"/> <path d=\"M8 12H3\"/>", "star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/> <path d=\"M12 2v2\"/> <path d=\"M12 20v2\"/> <path d=\"m4.93 4.93 1.41 1.41\"/> <path d=\"m17.66 17.66 1.41 1.41\"/> <path d=\"M2 12h2\"/> <path d=\"M20 12h2\"/> <path d=\"m6.34 17.66-1.41 1.41\"/> <path d=\"m19.07 4.93-1.41 1.41\"/>", "table-2": "<path d=\"M3 9h18\"/> <path d=\"M9 3v18\"/> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>", "tag": "<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/> <circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>", "timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/> <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/> <circle cx=\"12\" cy=\"14\" r=\"8\"/>", "trash-2": "<path d=\"M10 11v6\"/> <path d=\"M14 11v6\"/> <path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/> <path d=\"M3 6h18\"/> <path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>", "triangle-alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/> <path d=\"M12 9v4\"/> <path d=\"M12 17h.01\"/>", "undo-2": "<path d=\"M9 14 4 9l5-5\"/> <path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>", "upload": "<path d=\"M12 3v12\"/> <path d=\"m17 8-5-5-5 5\"/> <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>", "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/> <circle cx=\"12\" cy=\"7\" r=\"4\"/>", "wand-sparkles": "<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"/> <path d=\"m14 7 3 3\"/> <path d=\"M5 6v4\"/> <path d=\"M19 14v4\"/> <path d=\"M10 2v2\"/> <path d=\"M7 8H3\"/> <path d=\"M21 16h-4\"/> <path d=\"M11 3H9\"/>", "wifi-off": "<path d=\"M12 20h.01\"/> <path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/> <path d=\"M5 12.859a10 10 0 0 1 5.17-2.69\"/> <path d=\"M19 12.859a10 10 0 0 0-2.007-1.523\"/> <path d=\"M2 8.82a15 15 0 0 1 4.177-2.643\"/> <path d=\"M22 8.82a15 15 0 0 0-11.288-3.764\"/> <path d=\"m2 2 20 20\"/>", "wifi": "<path d=\"M12 20h.01\"/> <path d=\"M2 8.82a15 15 0 0 1 20 0\"/> <path d=\"M5 12.859a10 10 0 0 1 14 0\"/> <path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/>", "x": "<path d=\"M18 6 6 18\"/> <path d=\"m6 6 12 12\"/>", "zoom-in": "<circle cx=\"11\" cy=\"11\" r=\"8\"/> <line x1=\"21\" x2=\"16.65\" y1=\"21\" y2=\"16.65\"/> <line x1=\"11\" x2=\"11\" y1=\"8\" y2=\"14\"/> <line x1=\"8\" x2=\"14\" y1=\"11\" y2=\"11\"/>", "zoom-out": "<circle cx=\"11\" cy=\"11\" r=\"8\"/> <line x1=\"21\" x2=\"16.65\" y1=\"21\" y2=\"16.65\"/> <line x1=\"8\" x2=\"14\" y1=\"11\" y2=\"11\"/>"};
  var TZ = "Australia/Melbourne";
  var LOCALE = "en-AU";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var MODULES = [
    { key: "graph", label: "Graph", icon: "share-2", summary: "Explore how tracks connect" },
    { key: "library", label: "Library", icon: "library-big", summary: "Every track, filtered and sorted" },
    { key: "sets", label: "Set builder", icon: "list-music", summary: "Running order, energy wave, saved sets" },
    { key: "paths", label: "Pathfinder", icon: "route", summary: "Routes from one track to another" },
    { key: "harmony", label: "Key & mood", icon: "piano", summary: "Camelot keys, mood and energy" },
    { key: "sources", label: "Sources", icon: "radio-tower", summary: "Tracklists, radio, targets and imports" },
    { key: "pipeline", label: "Pipeline", icon: "activity", summary: "Scrapers, jobs, health and data quality" },
    { key: "services", label: "Services", icon: "plug", summary: "Spotify, TIDAL, API keys and settings" }
  ];

  var WARNED = {};
  function icon(name, opts) {
    opts = opts || {};
    var inner = ICONS[name];
    if (!inner) { if (window.console && !WARNED[name]) { WARNED[name] = 1; console.warn("SongNodes.icon: \"" + name + "\" is not in the icon set; drawing circle-help. Add the icon to assets/Icons or use one of SongNodes.iconNames."); } inner = ICONS["circle-help"]; }
    var size = opts.size || 18;
    var a11y = opts.label ? ' role="img" aria-label="' + esc(opts.label) + '"' : ' aria-hidden="true" focusable="false"';
    return '<svg class="sn-icon' + (opts.cls ? " " + esc(opts.cls) : "") + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '"' + a11y + '>' + inner + "</svg>";
  }

  var KEY_NAMES = { "1A": "A♭ minor", "1B": "B major", "2A": "E♭ minor", "2B": "F♯ major", "3A": "B♭ minor", "3B": "D♭ major", "4A": "F minor", "4B": "A♭ major", "5A": "C minor", "5B": "E♭ major", "6A": "G minor", "6B": "B♭ major", "7A": "D minor", "7B": "F major", "8A": "A minor", "8B": "C major", "9A": "E minor", "9B": "G major", "10A": "B minor", "10B": "D major", "11A": "F♯ minor", "11B": "A major", "12A": "D♭ minor", "12B": "E major" };
  var NOTE = { "C": 0, "C#": 1, "DB": 1, "D": 2, "D#": 3, "EB": 3, "E": 4, "F": 5, "F#": 6, "GB": 6, "G": 7, "G#": 8, "AB": 8, "A": 9, "A#": 10, "BB": 10, "B": 11 };
  var MINOR_BY_PC = { 8: "1A", 3: "2A", 10: "3A", 5: "4A", 0: "5A", 7: "6A", 2: "7A", 9: "8A", 4: "9A", 11: "10A", 6: "11A", 1: "12A" };
  var MAJOR_BY_PC = { 11: "1B", 6: "2B", 1: "3B", 8: "4B", 3: "5B", 10: "6B", 5: "7B", 0: "8B", 7: "9B", 2: "10B", 9: "11B", 4: "12B" };

  function camelot(input) {
    if (input == null) return null;
    var s = String(input).trim().replace("♯", "#").replace("♭", "b");
    var m = /^(1[0-2]|[1-9])\s*([AaBb])$/.exec(s);
    if (m) return m[1] + m[2].toUpperCase();
    m = /^([A-Ga-g])([#b]?)\s*(m|min|minor|maj|major)?$/.exec(s);
    if (!m) return null;
    var pc = NOTE[(m[1] + m[2]).toUpperCase()];
    if (pc == null) return null;
    var minor = m[3] && /^m(in(or)?)?$/i.test(m[3]) && !/^maj/i.test(m[3]);
    return minor ? MINOR_BY_PC[pc] : MAJOR_BY_PC[pc];
  }
  function keyName(code) { code = camelot(code); return code ? KEY_NAMES[code] : null; }

  function compat(a, b) {
    a = camelot(a); b = camelot(b);
    if (!a || !b) return { level: "unknown", label: "key ?" };
    var na = parseInt(a, 10), nb = parseInt(b, 10), la = a.slice(-1), lb = b.slice(-1);
    var d = ((nb - na) % 12 + 12) % 12;
    if (la === lb) {
      if (d === 0) return { level: "perfect", label: "same key" };
      if (d === 1) return { level: "compatible", label: "+1 key" };
      if (d === 11) return { level: "compatible", label: "−1 key" };
      if (d === 2) return { level: "possible", label: "+2 energy boost" };
      if (d === 10) return { level: "possible", label: "−2 energy drop" };
      if (d === 7) return { level: "possible", label: "+7 lift" };
      return { level: "clash", label: "key clash" };
    }
    if (d === 0) return { level: "perfect", label: "relative " + la + "↔" + lb };
    return { level: "clash", label: "key clash" };
  }

  function tier(e) { e = Number(e); if (!e) return null; return e <= 4 ? "low" : e <= 7 ? "building" : "high"; }
  var TIER_LABEL = { low: "Low 1–4", building: "Building 5–7", high: "High 8–10" };

  function roundHalfUp(x) { var a = Math.floor(Math.round(Math.abs(x) * 1e6) / 1e6 + 0.5); return x < 0 && a ? -a : a; }
  function knownEnergy(e) { e = e == null || e === "" ? NaN : Number(e); return e >= 1 && e <= 10 ? e : null; }
  function knownBpm(b) { b = b == null || b === "" ? NaN : Number(b); return b > 0 && isFinite(b) ? b : null; }

  var ENERGY_MOVES = {
    hold: { level: "perfect", label: "hold" }, step_up: { level: "perfect", label: "step up" },
    lift: { level: "clash", label: "push" }, jarring: { level: "clash", label: "jarring" },
    reset_drop: { level: "perfect", label: "trough reset" }, step_down: { level: "compatible", label: "step down" },
    unknown: { level: "unknown", label: "energy ?" }
  };
  function energyMove(move) { var m = ENERGY_MOVES[move] || ENERGY_MOVES.unknown; return { level: m.level, label: m.label, move: ENERGY_MOVES[move] ? move : "unknown" }; }

  function energyStep(prev, next, before) {
    prev = knownEnergy(prev); next = knownEnergy(next);
    if (prev == null || next == null) return { level: "unknown", label: "energy ?", move: "unknown" };
    var n = roundHalfUp(next - prev), b = knownEnergy(before);
    if (n === 0) return { level: "perfect", label: "energy hold", move: "hold" };
    if (n === 1) return { level: "perfect", label: "energy +1", move: "step_up" };
    if (n >= 4) return { level: "clash", label: "energy +" + n + ": jarring, step up one at a time", move: "jarring" };
    if (n >= 2) return { level: "clash", label: "energy +" + n + ": too steep, step up one at a time", move: "lift" };
    if (n === -1) return b != null && roundHalfUp(prev - b) === -1 ? { level: "possible", label: "second −1 in a row: drop 2–3 at once instead", move: "step_down" } : { level: "compatible", label: "energy −1", move: "step_down" };
    if (n >= -4) return { level: "perfect", label: "drop −" + -n + ": trough reset", move: "reset_drop" };
    return { level: "clash", label: "drop −" + -n + ": jarring, drop 2–4 at once", move: "jarring" };
  }
  function bpmLevel(g) { return g <= 2 ? "perfect" : g <= 4 ? "compatible" : g <= 8 ? "possible" : "clash"; }

  function bpmStep(a, b) {
    a = knownBpm(a); b = knownBpm(b);
    if (a == null || b == null) return { level: "unknown", label: "BPM ?", relation: null, gap: null };
    var d = roundHalfUp(b - a), ad = Math.abs(d);
    var dbl = Math.abs(roundHalfUp(b / 2 - a)), hlf = Math.abs(roundHalfUp(b * 2 - a));
    var rel = dbl <= hlf ? "double_time" : "half_time", g = Math.min(dbl, hlf);
    if (g < ad && g <= 8) { var lv = bpmLevel(g); return { level: lv === "perfect" ? "compatible" : lv, label: rel === "double_time" ? "double time" : "half time", relation: rel, gap: g }; }
    return { level: bpmLevel(ad), label: d === 0 ? "same BPM" : (d > 0 ? "+" : "−") + ad + " BPM", relation: "direct", gap: ad };
  }

  var EDGE_CUTS_DEFAULT = [0.25, 0.5, 0.75];
  var EDGE_BAND_LABEL = { 1: "Weak", 2: "Fair", 3: "Strong", 4: "Very strong" };

  function edgeBand(w, cuts) { cuts = cuts || EDGE_CUTS_DEFAULT; w = Number(w) || 0; return w < cuts[0] ? 1 : w < cuts[1] ? 2 : w < cuts[2] ? 3 : 4; }

  function fitEdgeCuts(weights) {
    var w = (weights || []).map(Number).filter(function (x) { return x >= 0 && x <= 1; }).sort(function (a, b) { return a - b; });
    if (w.length < 200) return { cuts: EDGE_CUTS_DEFAULT.slice(), quartiles: null, breaks: null, agree: null, links: w.length, method: "default" };
    function q(p) { var i = (w.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return +(w[lo] + (w[hi] - w[lo]) * (i - lo)).toFixed(2); }
    var quart = [q(0.25), q(0.5), q(0.75)];
    var bins = [], cnt = {}; w.forEach(function (x) { var k = Math.round(x * 100); cnt[k] = (cnt[k] || 0) + 1; });
    Object.keys(cnt).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { bins.push([k / 100, cnt[k]]); });
    var n = bins.length, K = Math.min(4, n), INF = 1e18;
    var cw = [0], cs = [0], cq = [0];
    bins.forEach(function (b, i) { cw[i + 1] = cw[i] + b[1]; cs[i + 1] = cs[i] + b[0] * b[1]; cq[i + 1] = cq[i] + b[0] * b[0] * b[1]; });
    function ssd(i, j) { var c = cw[j] - cw[i], s = cs[j] - cs[i]; return c ? (cq[j] - cq[i]) - s * s / c : 0; }
    var D = [], P = [];
    for (var k = 0; k <= K; k++) { D[k] = []; P[k] = []; for (var j = 0; j <= n; j++) D[k][j] = INF; }
    D[0][0] = 0;
    for (k = 1; k <= K; k++) for (j = k; j <= n; j++) for (var i = k - 1; i < j; i++) { var v = D[k - 1][i] + ssd(i, j); if (v < D[k][j]) { D[k][j] = v; P[k][j] = i; } }
    var starts = [], jj = n; for (k = K; k >= 1; k--) { var ii = P[k][jj]; starts.unshift(ii); jj = ii; }
    var brk = starts.slice(1).map(function (s) { return bins[s][0]; });
    while (brk.length < 3) brk.push(1);
    var agree = brk.every(function (b, x) { return Math.abs(b - quart[x]) <= 0.1; });
    return { cuts: quart, quartiles: quart, breaks: brk, agree: agree, links: w.length, method: "quartiles" };
  }

  function edgeVisibility(links, opts) {
    opts = opts || {};
    var cuts = opts.cuts || EDGE_CUTS_DEFAULT, focus = {}, top = {}, per = {};
    (opts.focus || []).forEach(function (id) { if (id != null) focus[id] = 1; });
    links.forEach(function (l, i) { [l.source, l.target].forEach(function (id) { (per[id] = per[id] || []).push(i); }); });
    Object.keys(per).forEach(function (id) { per[id].sort(function (a, b) { return links[b].weight - links[a].weight || a - b; }).slice(0, 2).forEach(function (i) { top[i] = 1; }); });
    return links.map(function (l, i) {
      var band = edgeBand(l.weight, cuts), f = !!(focus[l.source] || focus[l.target]);
      var show = band > 1 || f || top[i] === 1 || l.source === opts.anchor || l.target === opts.anchor;
      return { link: l, band: band, show: show, focus: f, i: i };
    }).sort(function (a, b) { return a.link.weight - b.link.weight || a.i - b.i; });
  }

  function seatBox(r, labelWidth, now) { var h = Math.max(r + 5, 8); return [-h, now ? -(r + 24) : -h, Math.max(h, r + (labelWidth ? (10 + labelWidth) / (now ? 1 : 1.5) + 2 : 0)), h]; }

  function ringLayout(nodes, links, opts) {
    opts = opts || {};
    var FIRST = opts.first || 58, STEP = opts.step || 40, ASP = opts.aspect || 1.7, GAP = opts.seatGap || 30, GOLD = 2.399963, SECTOR = opts.sector || Math.PI / 6;
    var byId = {}, adj = {}, order = [];
    nodes.forEach(function (n) { byId[n.id] = n; adj[n.id] = []; order.push(n.id); });
    links.forEach(function (l) { if (byId[l.source] && byId[l.target] && l.source !== l.target) { adj[l.source].push([l.target, +l.weight || 0]); adj[l.target].push([l.source, +l.weight || 0]); } });
    if (!order.length) return { pos: {}, anchor: null, rings: 0 };
    var anchor = opts.anchor != null && byId[opts.anchor] ? opts.anchor : order.slice().sort(function (a, b) { return adj[b].length - adj[a].length || String(a).localeCompare(String(b)); })[0];
    var pos = {}, grid = {}, CELL = 64, best = {}, bestPar = {}, placedN = 0, maxRing = 0, seq = 0, outer = 0;

    var rank = {}; order.forEach(function (id, i) { rank[id] = i; });
    function heap(before) {
      var h = [];
      return {
        size: function () { return h.length; },
        push: function (e) { h.push(e); var i = h.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!before(h[i], h[p])) break; var t = h[i]; h[i] = h[p]; h[p] = t; i = p; } },
        pop: function () { var top = h[0], last = h.pop(); if (h.length) { h[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && before(h[l], h[m])) m = l; if (r < h.length && before(h[r], h[m])) m = r; if (m === i) break; var t = h[i]; h[i] = h[m]; h[m] = t; i = m; } } return top; }
      };
    }

    var next = heap(function (a, b) { return a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] < b[2]; });

    var byLinks = order.slice().sort(function (a, b) { return adj[b].length - adj[a].length || rank[a] - rank[b]; }), lp = 0;
    function boxOf(id, x, y) { var b = byId[id].box || [-12, -12, 12, 12]; return [x + b[0], y + b[1], x + b[2], y + b[3]]; }
    function cells(bx, f) { for (var cx = Math.floor(bx[0] / CELL); cx <= Math.floor(bx[2] / CELL); cx++) for (var cy = Math.floor(bx[1] / CELL); cy <= Math.floor(bx[3] / CELL); cy++) f(cx + "," + cy); }
    function free(bx) { var ok = true; cells(bx, function (k) { if (!ok || !grid[k]) return; for (var i = 0; i < grid[k].length; i++) { var o = grid[k][i]; if (bx[0] < o[2] && o[0] < bx[2] && bx[1] < o[3] && o[1] < bx[3]) { ok = false; return; } } }); return ok; }
    function put(id, x, y, ring) {
      pos[id] = { x: x, y: y, ring: ring }; placedN++; maxRing = Math.max(maxRing, ring);
      var bx = boxOf(id, x, y); cells(bx, function (k) { (grid[k] = grid[k] || []).push(bx); });
      adj[id].forEach(function (e) { var j = e[0]; if (!pos[j] && (best[j] == null || e[1] > best[j])) { best[j] = e[1]; bestPar[j] = id; next.push([e[1], adj[j].length, rank[j], j]); } });
    }
    function angDiff(a, b) { var d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }

    function seatCount(rg) { return Math.max(8, Math.floor(2 * Math.PI * (FIRST + (rg - 1) * STEP) / GAP)); }
    function seatAngle(count, k) { return 2 * Math.PI * k / count - Math.PI / 2; }
    put(anchor, 0, 0, 0);
    var prev = opts.prev || {};
    if (prev[anchor] && prev[anchor].ring === 0) order.forEach(function (id) { var p = prev[id]; if (!pos[id] && p && p.ring > 0 && free(boxOf(id, p.x, p.y))) put(id, p.x, p.y, p.ring); });
    while (placedN < order.length) {
      var id = null;
      while (next.size()) { var e = next.pop(); if (!pos[e[3]] && e[0] === best[e[3]]) { id = e[3]; break; } }
      var par = id == null ? null : bestPar[id];
      if (id == null) { while (pos[byLinks[lp]]) lp++; id = byLinks[lp]; }
      if (par == null && !outer) outer = maxRing + 1;
      var minRing = par == null ? outer : par === anchor ? 1 : pos[par].ring, bound = par != null && par !== anchor;
      var target = (par == null || par === anchor) ? -Math.PI / 2 + (seq++) * GOLD : Math.atan2(pos[par].y, pos[par].x / ASP);
      var done = false;
      for (var rg = Math.max(1, minRing); rg < minRing + 400 && !done; rg++) {

        var R = FIRST + (rg - 1) * STEP, count = seatCount(rg), k0 = 0, d0 = Infinity;
        var guess = Math.round((target + Math.PI / 2) * count / (2 * Math.PI));
        for (var g = guess - 1; g <= guess + 1; g++) { var gi = ((g % count) + count) % count, gd = angDiff(seatAngle(count, gi), target); if (gd < d0 || (gd === d0 && gi < k0)) { d0 = gd; k0 = gi; } }
        var lo = k0, hi = (k0 + 1) % count, dl = d0, dh = angDiff(seatAngle(count, hi), target);
        for (var taken = 0; taken < count && !done; taken++) {
          var useLo = taken + 1 === count ? true : dl !== dh ? dl < dh : lo < hi, a = seatAngle(count, useLo ? lo : hi);
          if (bound && (useLo ? dl : dh) > SECTOR + 1e-9) break;
          var x = +(R * ASP * Math.cos(a)).toFixed(1), y = +(R * Math.sin(a)).toFixed(1);
          if (free(boxOf(id, x, y))) { put(id, x, y, rg); done = true; break; }
          if (useLo) { lo = (lo - 1 + count) % count; dl = angDiff(seatAngle(count, lo), target); } else { hi = (hi + 1) % count; dh = angDiff(seatAngle(count, hi), target); }
        }
      }
      if (!done) put(id, 0, FIRST + (maxRing + 1) * STEP, maxRing + 1);
      if (par == null) outer = Math.max(outer, pos[id].ring);
    }
    return { pos: pos, anchor: anchor, rings: maxRing };
  }

  function neighbourhood(nodes, links, opts) {
    opts = opts || {};
    var STEPS = opts.steps == null ? 3 : opts.steps, MAX = opts.max == null ? 200 : opts.max;
    var adj = {}, order = [];
    nodes.forEach(function (n) { adj[n.id] = []; order.push(n.id); });
    links.forEach(function (l) { if (adj[l.source] && adj[l.target] && l.source !== l.target) { adj[l.source].push([l.target, +l.weight || 0]); adj[l.target].push([l.source, +l.weight || 0]); } });
    if (!order.length) return { ids: [], hops: {}, anchor: null, total: 0, capped: false };
    var anchor = opts.anchor != null && adj[opts.anchor] ? opts.anchor : order.reduce(function (a, b) { return adj[b].length > adj[a].length || (adj[b].length === adj[a].length && String(b).localeCompare(String(a)) < 0) ? b : a; });
    var heap = [], seq = 0;
    function before(a, b) { return a.w !== b.w ? a.w > b.w : a.deg !== b.deg ? a.deg > b.deg : a.seq < b.seq; }
    function push(e) { heap.push(e); var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (!before(heap[i], heap[p])) break; var t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } }
    function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && before(heap[l], heap[m])) m = l; if (r < heap.length && before(heap[r], heap[m])) m = r; if (m === i) break; var t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m; } } return top; }
    var hops = {}, ids = [];
    function take(id, h) { hops[id] = h; ids.push(id); if (h < STEPS) adj[id].forEach(function (e) { if (hops[e[0]] == null) push({ id: e[0], w: e[1], deg: adj[e[0]].length, h: h + 1, seq: seq++ }); }); }
    take(anchor, 0);
    var capped = false;
    while (heap.length) {
      var e = pop(); if (hops[e.id] != null) continue;
      if (ids.length >= MAX) { capped = true; break; }
      take(e.id, e.h);
    }
    return { ids: ids, hops: hops, anchor: anchor, total: order.length, capped: capped };
  }

  function toDate(d) { return d instanceof Date ? d : new Date(d); }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function parts(d) {
    try {
      var p = {}; new Intl.DateTimeFormat("en-AU", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(toDate(d)).forEach(function (x) { p[x.type] = x.value; });
      var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[String(p.weekday).slice(0, 3)];
      return { y: +p.year, m: +p.month, d: +p.day, wd: wd, hh: p.hour === "24" ? "00" : p.hour, mm: p.minute };
    } catch (e) { return null; }
  }

  function dateOnly(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? { y: +m[1], m: +m[2], d: +m[3], wd: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() } : null; }
  function fmt(d, o) { try { return new Intl.DateTimeFormat(LOCALE, Object.assign({ timeZone: TZ }, o)).format(toDate(d)); } catch (e) { return ""; } }
  var format = {
    date: function (d) { var p = dateOnly(d) || parts(d); return p ? p.d + " " + MONTHS[p.m - 1] + " " + p.y : ""; },
    day: function (d) { var p = dateOnly(d) || parts(d); return p ? WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] : ""; },
    month: function (d) { var p = dateOnly(d) || parts(d); return p ? MONTHS[p.m - 1] + " " + p.y : ""; },
    time: function (d) { var p = parts(d); return p ? p.hh + ":" + p.mm : ""; },
    dateTime: function (d) { return format.date(d) + ", " + format.time(d); },
    zone: function (d) { var p = ""; try { p = new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, timeZoneName: "short" }).formatToParts(toDate(d)).filter(function (x) { return x.type === "timeZoneName"; })[0].value; } catch (e) {} return p; },
    stamp: function (d) { return format.dateTime(d) + " " + format.zone(d); },
    relative: function (d, now) {
      var s = Math.round(((now ? toDate(now) : new Date()) - toDate(d)) / 1000);
      if (s < 45) return "just now";
      if (s < 3600) return Math.round(s / 60) + " min ago";
      if (s < 86400) return Math.round(s / 3600) + " h ago";
      if (s < 7 * 86400) return Math.round(s / 86400) + " d ago";
      return format.date(d);
    },

    duration: function (sec) {
      if (sec == null || isNaN(sec)) return "–";
      sec = Math.round(sec); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
      return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
    },

    span: function (sec) { var m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? h + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; },
    count: function (n) { return n == null ? "–" : Number(n).toLocaleString(LOCALE); },
    bpm: function (b) { return b == null ? "–" : (Math.round(b * 10) / 10).toLocaleString(LOCALE, { maximumFractionDigits: 1 }); },
    percent: function (x, digits) { return x == null ? "–" : (x * 100).toFixed(digits || 0) + "%"; },
    dateOnly: function (s) { var p = dateOnly(s); return p ? p.d + " " + MONTHS[p.m - 1] + " " + p.y : ""; },

    dayLong: function (d) { var p = dateOnly(d) || parts(d); return p ? WDAYS_LONG[p.wd] + " " + p.d + " " + MONTHS_LONG[p.m - 1] + " " + p.y : ""; },

    range: function (a, b) {
      var p = dateOnly(a), q = dateOnly(b);
      if (!p && !q) return "";
      if (!p || !q) { p = p || q; return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " " + p.y; }
      if (a > b) { var t = p; p = q; q = t; }
      var end = WDAYS[q.wd] + " " + q.d + " " + MONTHS[q.m - 1] + " " + q.y;
      if (p.y === q.y && p.m === q.m && p.d === q.d) return end;
      if (p.y === q.y && p.m === q.m) return WDAYS[p.wd] + " " + p.d + " – " + end;
      if (p.y === q.y) return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " – " + end;
      return WDAYS[p.wd] + " " + p.d + " " + MONTHS[p.m - 1] + " " + p.y + " – " + end;
    }
  };

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function isoOf(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() + "-" + pad2(t.getUTCMonth() + 1) + "-" + pad2(t.getUTCDate()); }
  function utc(iso) { var p = dateOnly(iso); return p ? Date.UTC(p.y, p.m - 1, p.d) : NaN; }
  var calendar = {

    today: function (now) { var p = parts(now || new Date()); return p ? isoOf(p.y, p.m, p.d) : null; },
    iso: isoOf,

    month: function (y, m) {
      var first = new Date(Date.UTC(y, m - 1, 1)), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
      var lead = (first.getUTCDay() + 6) % 7, weeks = [], week = [], i;
      for (i = 0; i < lead; i++) week.push(null);
      for (i = 1; i <= n; i++) {
        week.push({ iso: isoOf(y, m, i), y: y, m: m, d: i, wd: (first.getUTCDay() + i - 1) % 7 });
        if (week.length === 7) { weeks.push(week); week = []; }
      }
      if (week.length) { while (week.length < 7) week.push(null); weeks.push(week); }
      return weeks;
    },
    addDays: function (iso, n) { var t = utc(iso); if (isNaN(t)) return null; t = new Date(t + n * 86400000); return isoOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); },

    addMonths: function (iso, n) {
      var p = dateOnly(iso); if (!p) return null;
      var k = p.y * 12 + (p.m - 1) + n, y = Math.floor(k / 12), m = k - y * 12 + 1, last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return isoOf(y, m, Math.min(p.d, last));
    },

    compare: function (a, b) { return a === b ? 0 : (a < b ? -1 : 1); },

    days: function (a, b) { var x = utc(a), y = utc(b); return isNaN(x) || isNaN(y) ? 0 : Math.abs(Math.round((y - x) / 86400000)) + 1; },

    weekStart: function (iso) { var p = dateOnly(iso); return p ? calendar.addDays(iso, -((p.wd + 6) % 7)) : null; },

    preset: function (id, today) {
      var t = today || calendar.today(), mon = calendar.weekStart(t);
      switch (id) {
        case "last-7-days": return [calendar.addDays(t, -6), t];
        case "last-30-days": return [calendar.addDays(t, -29), t];
        case "this-year": return [t.slice(0, 4) + "-01-01", t];
        case "last-week": return [calendar.addDays(mon, -7), calendar.addDays(mon, -1)];
        case "this-week": return [mon, calendar.addDays(mon, 6)];
        case "next-week": return [calendar.addDays(mon, 7), calendar.addDays(mon, 13)];
      }
      return null;
    },
    PRESET_LABELS: { "last-7-days": "Last 7 days", "last-30-days": "Last 30 days", "this-year": "This year", "last-week": "Last week", "this-week": "This week", "next-week": "Next week" },
    MONTHS_LONG: MONTHS_LONG, WDAYS_LONG: WDAYS_LONG
  };

  var STATUS_MAP = {

    pending: ["idle", "Queued"], queued: ["idle", "Queued"], running: ["running", "Running"], processing: ["running", "Processing"], in_progress: ["running", "In progress"], validating: ["running", "Validating"],
    completed: ["ok", "Done"], success: ["ok", "Done"], skipped: ["idle", "Skipped"], partial: ["warn", "Partly done"], cancelled: ["idle", "Cancelled"], timeout: ["bad", "Timed out"], failed: ["bad", "Failed"], error: ["bad", "Error"],
    idle: ["idle", "Idle"], disabled: ["idle", "Off"], circuit_open: ["bad", "Paused after errors"], cooldown: ["warn", "Cooling down"],

    healthy: ["ok", "Healthy"], ok: ["ok", "OK"], degraded: ["warn", "Degraded"], unhealthy: ["bad", "Down"], critical: ["bad", "Critical"], untested: ["idle", "Not tested"], not_configured: ["idle", "Not set up"], not_initialized: ["idle", "Starting"],

    closed: ["ok", "Normal"], half_open: ["warn", "Testing"], open: ["bad", "Paused after errors"],

    warning: ["warn", "Warning"], info: ["info", "Note"],

    saving: ["running", "Saving…"], saved: ["ok", "Saved"]
  };
  var GLYPH = { ok: "●", fair: "◐", warn: "▲", bad: "✕", info: "i", running: "↻", idle: "–", perfect: "●", compatible: "◐", possible: "○", clash: "✕", unknown: "?" };

  var DOMAIN_MAP = {
    confidence: { high: ["ok", "High confidence"], medium: ["fair", "Medium confidence"], low: ["warn", "Low confidence"] },
    priority: { critical: ["bad", "Critical"], high: ["info", "High priority"], medium: ["idle", "Medium priority"], low: ["idle", "Low priority"] }
  };

  function status(raw, domain) { var k = String(raw || "").toLowerCase(); var v = (domain && DOMAIN_MAP[domain] && DOMAIN_MAP[domain][k]) || STATUS_MAP[k]; return v ? { status: v[0], label: v[1], glyph: GLYPH[v[0]] } : { status: "info", label: String(raw == null ? "–" : raw), glyph: GLYPH.info }; }

  var html = {
    energy: function (e) {
      if (!e) return '<span class="sn-none">–</span>';
      var segs = ""; for (var i = 1; i <= 10; i++) segs += '<i class="' + (i <= e ? "on" : "") + '"></i>';
      return '<span class="sn-energy" title="Energy ' + e + " · " + TIER_LABEL[tier(e)] + '"><span class="sn-energy__bar" aria-hidden="true">' + segs + '</span><span class="sn-energy__n">' + e + '</span><span class="sn-sr"> of 10, ' + tier(e) + " tier</span></span>";
    },
    key: function (k, withName) {
      var c = camelot(k);
      if (!c) return '<span class="sn-key" data-unknown><span aria-hidden="true">–</span><span class="sn-sr">Key not set</span></span>';
      return '<span class="sn-key" data-key="' + c + '" title="' + esc(KEY_NAMES[c]) + '">' + c + (withName ? ' <span class="sn-key__name">' + esc(KEY_NAMES[c]) + "</span>" : "") + "</span>";
    },
    pill: function (raw, label) { var s = status(raw); return '<span class="sn-pill" data-status="' + s.status + '">' + esc(label || s.label) + "</span>"; },
    compat: function (level, label) { return '<span class="sn-pill" data-compat="' + esc(level) + '">' + esc(label || level) + "</span>"; },
    link: function (mod, href, text) { return '<a class="sn-link sn-m-' + esc(mod) + '" href="' + esc(href) + '">' + esc(text) + "</a>"; },
    title: function (lead, title, size) { return '<h1 class="sn-title ' + (size || "title-m") + '"><span class="sn-lead">' + esc(lead) + ":</span> " + esc(title) + "</h1>"; }
  };

  function dateRange(el, opts) {
    opts = opts || {};
    var C = calendar, today = opts.today || C.today(), uid = "sn-dr-" + (++dateRange.n);
    var from = opts.from || null, to = opts.to || null, pressed = opts.preset || null;
    var marks = {}, key = [], seen = {};
    (opts.marks || []).forEach(function (mk) {
      (marks[mk.date] = marks[mk.date] || []).push(mk);
      var k = (mk.code || "·") + "|" + mk.kind;
      if (!seen[k]) { seen[k] = 1; key.push(mk); }
    });
    var presets = (opts.presets || ["last-7-days", "last-30-days", "this-year"]).map(function (p) {
      return typeof p === "string" ? { id: p, label: C.PRESET_LABELS[p], range: function () { return C.preset(p, today); } } : { id: p.id, label: p.label, range: typeof p.range === "function" ? p.range : function () { return p.range; } };
    });
    var focusIso = from || today, view = (from || today).slice(0, 8) + "01";

    el.classList.add("sn-date-range");
    el.innerHTML =
      '<div class="sn-popover__head"><h3 class="sn-popover__title" id="' + uid + '-t" tabindex="-1">' + esc(opts.title || "Pick the dates") + "</h3>" +
      '<button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" type="button" aria-label="Close" title="Close" data-dr="close">' + icon("x") + "</button></div>" +
      '<div class="sn-date-range__body"><div class="sn-date-range__months"></div>' +
      (presets.length ? '<div class="sn-date-range__presets" role="group" aria-label="Preset dates">' + presets.map(function (p) { return '<button type="button" class="sn-chip" aria-pressed="false" data-preset="' + esc(p.id) + '">' + esc(p.label) + "</button>"; }).join("") + "</div>" : "") +
      "</div>" +
      (key.length ? '<ul class="sn-date-range__key" aria-label="Key">' + key.map(function (mk) { return "<li>" + (mk.code ? '<span class="sn-date-range__code">' + esc(mk.code) + "</span>" : '<span class="sn-date-range__dot" aria-hidden="true"></span>') + " " + esc(mk.kind) + "</li>"; }).join("") + '<li><span class="sn-date-range__now-bar" aria-hidden="true"></span> Today</li></ul>' : "") +
      '<div class="sn-date-range__foot"><p class="sn-date-range__sum"></p>' +
      '<button type="button" class="sn-btn sn-btn--quiet" data-dr="clear">Clear</button>' +
      '<button type="button" class="sn-btn sn-btn--primary" data-dr="apply">' + esc(opts.outcome || "Use these dates") + "</button></div>" +
      '<p class="sn-sr" role="status" aria-live="polite" id="' + uid + '-live"></p>';
    el.setAttribute("role", el.getAttribute("role") || "dialog");
    el.setAttribute("aria-labelledby", uid + "-t");
    var monthsEl = el.querySelector(".sn-date-range__months"), live = el.querySelector("#" + uid + "-live"), sumEl = el.querySelector(".sn-date-range__sum");

    function rangeOf(iso) {
      if (!from) return null;
      var b = to || from;
      if (iso === from && iso === b) return "single";
      if (iso === from) return "start";
      if (iso === b) return "end";
      return iso > from && iso < b ? "in" : null;
    }
    function nameOf(iso, r) {
      var s = format.dayLong(iso);
      (marks[iso] || []).forEach(function (mk) { s += ", " + mk.name + (mk.kind && mk.kind.toLowerCase() !== mk.name.toLowerCase() ? ", " + mk.kind.toLowerCase() : ""); });
      if (iso === today) s += ", today";
      if (r === "start") s += ", start of range"; else if (r === "end") s += ", end of range"; else if (r === "in") s += ", in range"; else if (r === "single") s += ", start and end of range";
      return s;
    }
    function monthHtml(first, idx) {
      var y = +first.slice(0, 4), m = +first.slice(5, 7), id = uid + "-m" + idx;
      var head = '<div class="sn-date-range__head">' +
        (idx === 0 ? '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet" data-dr="prev" aria-label="Previous month" title="Previous month">' + icon("chevron-left") + "</button>" : '<span class="sn-date-range__spacer"></span>') +
        '<h4 class="sn-date-range__title" id="' + id + '">' + MONTHS_LONG[m - 1] + " " + y + "</h4>" +
        '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet' + (idx === 0 ? " sn-date-range__next" : "") + '" data-dr="next" aria-label="Next month" title="Next month">' + icon("chevron-right") + "</button></div>";
      var rows = C.month(y, m).map(function (w) {
        return "<tr>" + w.map(function (c) {
          if (!c) return '<td role="gridcell" class="sn-date-range__blank"></td>';

          var r = rangeOf(c.iso), mk = marks[c.iso] || [], codes = mk.filter(function (x) { return x.code; }).slice(0, 2), dot = mk.filter(function (x) { return !x.code; })[0];
          var tip = mk.map(function (x) { return x.name; }).concat(c.iso === today ? ["Today"] : []).join(" · ");
          return '<td role="gridcell"' + (r ? ' aria-selected="true"' : "") + ">" +
            '<button type="button" class="sn-date-range__day" data-iso="' + c.iso + '" tabindex="' + (c.iso === focusIso ? 0 : -1) + '"' +
            (r ? ' data-range="' + r + '"' : "") + (c.iso === today ? ' data-today aria-current="date"' : "") + (codes.length ? ' data-mark' : "") + (codes.length > 1 ? ' data-marks="2"' : "") +
            (tip ? ' title="' + esc(tip) + '"' : "") + ' aria-label="' + esc(nameOf(c.iso, r)) + '">' +
            '<span class="sn-date-range__n">' + c.d + "</span>" +
            codes.map(function (x) { return '<span class="sn-date-range__mark" aria-hidden="true">' + esc(x.code) + "</span>"; }).join("") +
            (dot ? '<span class="sn-date-range__dot" aria-hidden="true"></span>' : "") + "</button></td>";
        }).join("") + "</tr>";
      }).join("");
      var dow = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(function (d) { return '<th scope="col" abbr="' + d + '" class="sn-date-range__dow"><span aria-hidden="true">' + d.slice(0, 2) + '</span><span class="sn-sr">' + d + "</span></th>"; }).join("");
      return '<div class="sn-date-range__month">' + head + '<table class="sn-date-range__grid" role="grid" aria-labelledby="' + id + '"><thead><tr>' + dow + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
    }
    function render(keepFocus) {
      var had = keepFocus && el.contains(document.activeElement) && document.activeElement.classList.contains("sn-date-range__day");
      monthsEl.innerHTML = monthHtml(view, 0) + monthHtml(C.addMonths(view, 1), 1);

      if (!monthsEl.querySelector('[tabindex="0"]')) { var b = monthsEl.querySelector(".sn-date-range__day"); if (b) { b.tabIndex = 0; focusIso = b.getAttribute("data-iso"); } }
      el.querySelectorAll("[data-preset]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === pressed)); });
      sumEl.innerHTML = from ? "<b>" + esc(format.range(from, to || from)) + "</b>" + (to ? " · " + C.days(from, to) + (C.days(from, to) === 1 ? " day" : " days") : " · pick the end date") : "No dates picked";
      el.querySelector('[data-dr="apply"]').setAttribute("aria-disabled", String(!from));
      if (had) focusDay(focusIso);
    }
    function visible(iso) { var b = monthsEl.querySelector('[data-iso="' + iso + '"]'); return b && b.offsetParent !== null ? b : null; }
    function moveTo(iso) {
      focusIso = iso;
      if (!visible(iso)) {
        var first = iso.slice(0, 8) + "01", one = !monthsEl.children[1] || monthsEl.children[1].offsetParent === null;
        view = !one && first > view ? C.addMonths(first, -1) : first;
        render(false);
      }
      monthsEl.querySelectorAll('.sn-date-range__day[tabindex="0"]').forEach(function (b) { b.tabIndex = -1; });
      focusDay(iso);
    }
    function focusDay(iso) { var b = visible(iso); if (b) { b.tabIndex = 0; b.focus(); } }
    function say(s) { live.textContent = ""; setTimeout(function () { live.textContent = s; }, 30); }
    function changed(announce) {
      render(true);
      if (announce) say(from && to ? format.range(from, to) + ", " + C.days(from, to) + (C.days(from, to) === 1 ? " day" : " days") + " picked." : from ? "From " + format.dayLong(from) + ". Now pick the end date." : "Dates cleared.");
      if (opts.onChange) opts.onChange(from, to, pressed);
    }
    function pick(iso) {
      pressed = null; focusIso = iso;
      if (!from || to) { from = iso; to = null; }
      else if (iso < from) { to = from; from = iso; }
      else { to = iso; }
      changed(true);
    }
    function showRange() {
      if (!from) return;
      var a = from.slice(0, 8) + "01", b = (to || from).slice(0, 8) + "01", one = monthsEl.children[1] && monthsEl.children[1].offsetParent === null;
      view = one || a === b || C.addMonths(a, 1) === b ? a : C.addMonths(b, -1);
      focusIso = a === view ? from : (to || from);
    }

    el.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t || !el.contains(t)) return;
      var a = t.getAttribute("data-dr");
      if (t.classList.contains("sn-date-range__day")) { pick(t.getAttribute("data-iso")); return; }
      if (t.hasAttribute("data-preset")) {
        var p = presets.filter(function (x) { return x.id === t.getAttribute("data-preset"); })[0], r = p.range();
        from = r[0]; to = r[1]; pressed = p.id; showRange(); render(false);
        say(p.label + ": " + format.range(from, to) + ", " + C.days(from, to) + " days.");
        if (opts.onChange) opts.onChange(from, to, pressed);
        return;
      }
      if (a === "prev" || a === "next") { view = C.addMonths(view, a === "prev" ? -1 : 1); focusIso = view; render(false); say(el.querySelector(".sn-date-range__title").textContent); return; }
      if (a === "clear") { from = to = null; pressed = null; changed(true); if (opts.onClear) opts.onClear(); return; }
      if (a === "apply") { if (!from) return; if (!to) to = from; if (opts.onApply) opts.onApply(from, to); return; }
      if (a === "close" && opts.onClose) opts.onClose();
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (opts.onClose) opts.onClose(); return; }
      var t = e.target; if (!t.classList || !t.classList.contains("sn-date-range__day")) return;
      var iso = t.getAttribute("data-iso"), wd = (dateOnly(iso).wd + 6) % 7, n = null;
      switch (e.key) {
        case "ArrowLeft": n = C.addDays(iso, -1); break;
        case "ArrowRight": n = C.addDays(iso, 1); break;
        case "ArrowUp": n = C.addDays(iso, -7); break;
        case "ArrowDown": n = C.addDays(iso, 7); break;
        case "Home": n = C.addDays(iso, -wd); break;
        case "End": n = C.addDays(iso, 6 - wd); break;
        case "PageUp": n = C.addMonths(iso, e.shiftKey ? -12 : -1); break;
        case "PageDown": n = C.addMonths(iso, e.shiftKey ? 12 : 1); break;
        case "Enter": case " ": e.preventDefault(); pick(iso); return;
        default: return;
      }
      e.preventDefault(); moveTo(n);
    });

    render(false); showRange(); render(false);
    var api = {
      el: el,
      get: function () { return { from: from, to: to, preset: pressed }; },

      set: function (a, b, presetId) { from = a || null; to = b || null; if (from && to && to < from) { var x = from; from = to; to = x; } pressed = presetId || null; showRange(); render(false); },

      focus: function () { var iso = from || today; if (!visible(iso)) { view = iso.slice(0, 8) + "01"; render(false); } focusIso = iso; monthsEl.querySelectorAll('.sn-date-range__day[tabindex="0"]').forEach(function (b) { b.tabIndex = -1; }); focusDay(iso); },
      show: function (iso) { view = iso.slice(0, 8) + "01"; render(false); }
    };
    return api;
  }
  dateRange.n = 0;

  var CSV_GUARD = /^[=+\-@\t\r]/;
  var CSV_NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)$/;
  var csv = {
    BOM: "﻿", EOL: "\r\n",

    guarded: function (s) { return CSV_GUARD.test(String(s)); },

    cell: function (value, opts) {
      if (value == null || (typeof value === "number" && !isFinite(value))) return "";
      var s = String(value), numeric = typeof value === "number" || !!(opts && opts.numeric && CSV_NUMBER.test(s));
      if (!numeric && CSV_GUARD.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    },

    row: function (values) {
      return values.map(function (v) { return v !== null && typeof v === "object" && "value" in v ? csv.cell(v.value, v) : csv.cell(v); }).join(",");
    },

    file: function (header, rows) {
      return csv.BOM + [csv.row(header)].concat((rows || []).map(csv.row)).join(csv.EOL) + csv.EOL;
    }
  };

  function tracklistText(name, tracks) {
    tracks = tracks || []; var t = 0, total = 0, lines = [];
    tracks.forEach(function (x) { total += Number(x.dur) > 0 ? Number(x.dur) : 0; });
    lines.push((name ? String(name) + " · " : "") + format.span(total) + " · " + tracks.length + (tracks.length === 1 ? " track" : " tracks"));
    tracks.forEach(function (x, i) {
      var key = camelot(x.key) || "–", bpm = knownBpm(x.bpm), clean = function (v) { return String(v == null ? "" : v).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim(); };
      var tt = Math.round(t), m = Math.floor(tt / 60), sec = tt % 60;
      lines.push(pad2(i + 1) + "  " + m + ":" + pad2(sec) + "  " + clean(x.artist) + " – " + clean(x.title) + "  [" + key + " · " + (bpm ? Math.round(bpm) : "–") + "]");
      t += Number(x.dur) > 0 ? Number(x.dur) : 0;
    });
    return lines.join("\n") + "\n";
  }

  var PREF_KEYS = { theme: "sn-theme", textSize: "sn-text-size", density: "sn-density", motion: "sn-motion", singleKey: "sn-single-key" };
  var KEPT = {}, REFUSED = {};
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function refused(k, err) {
    var kind = k.replace(/:.*$/, ""); if (REFUSED[kind]) return; REFUSED[kind] = 1;
    var name = kind.replace(/^sn-/, "").replace(/-/g, " ") + (kind === "sn-dismiss" ? "ed warning" : " setting");
    var what = "browser storage refused the " + name + ": kept for this visit only", type = err && err.name ? err.name : "Error";
    try {
      var d = window.SongNodes && window.SongNodes.diag;
      if (d && typeof d.warn === "function") d.warn("storage", what, { name: name, type: type });
      else if (window.console && console.warn) console.warn("SongNodes: " + what + " (" + type + ").");
    } catch (e2) {}
  }
  function store(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); delete KEPT[k]; return true; }
    catch (e) { KEPT[k] = v == null ? null : String(v); refused(k, e); return false; }
  }
  function read(k) { if (hasOwn(KEPT, k)) return KEPT[k]; try { return localStorage.getItem(k); } catch (e) { return null; } }
  var prefs = {

    setTheme: function (t) { var root = document.documentElement; if (!t || t === "system") { store(PREF_KEYS.theme, null); prefs.applySystem(); } else { store(PREF_KEYS.theme, t); root.setAttribute("data-theme", t); } },
    applySystem: function () { var light = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches; document.documentElement.setAttribute("data-theme", light ? "light" : "dark"); },
    setTextSize: function (s) { store(PREF_KEYS.textSize, s); if (s && s !== "m") document.documentElement.setAttribute("data-text-size", s); else document.documentElement.removeAttribute("data-text-size"); },

    setMotion: function (m) { store(PREF_KEYS.motion, m === "system" ? null : m); if (m && m !== "system") document.documentElement.setAttribute("data-motion", m); else document.documentElement.removeAttribute("data-motion"); },

    setSingleKey: function (on) { on = on !== false && on !== "off"; store(PREF_KEYS.singleKey, on ? null : "off"); if (on) document.documentElement.removeAttribute("data-single-key"); else document.documentElement.setAttribute("data-single-key", "off"); },
    singleKeyOn: function () { return read(PREF_KEYS.singleKey) !== "off"; },

    singleKeyBlocked: function (e) { if (e.ctrlKey || e.metaKey || e.altKey) return false; var t = e.target || {}; if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "") || t.isContentEditable) return true; return !prefs.singleKeyOn(); },
    setDensity: function (d) { store(PREF_KEYS.density, d); document.documentElement.setAttribute("data-density", d === "compact" ? "compact" : "comfortable"); },

    init: function () { var t = read(PREF_KEYS.theme); if (t) document.documentElement.setAttribute("data-theme", t); else prefs.applySystem(); var s = read(PREF_KEYS.textSize); if (s && s !== "m") document.documentElement.setAttribute("data-text-size", s); document.documentElement.setAttribute("data-density", read(PREF_KEYS.density) === "compact" ? "compact" : "comfortable"); var mo = read(PREF_KEYS.motion); if (mo) document.documentElement.setAttribute("data-motion", mo); if (read(PREF_KEYS.singleKey) === "off") document.documentElement.setAttribute("data-single-key", "off"); },
    get: function () { return { theme: read(PREF_KEYS.theme) || "system", textSize: read(PREF_KEYS.textSize) || "m", density: read(PREF_KEYS.density) || "comfortable", motion: read(PREF_KEYS.motion) || "system", singleKey: read(PREF_KEYS.singleKey) === "off" ? "off" : "on" }; },

    keptForVisit: function () { return Object.keys(KEPT); }
  };

  var ROW_ICONS_MAX = 4;
  function rowActions(list, o) {
    o = o || {}; var row = o.row || "", pre = (o.id || "ra") + "-", S = window.SongNodes;
    var visible = [], kebab = [];
    (list || []).forEach(function (x) { if (!x.menu && !x.danger && visible.length < ROW_ICONS_MAX) visible.push(x); else kebab.push(x); });
    var icons = visible.map(function (x, i) {
      var tip = x.tip ? (String(x.tip).indexOf(x.name) === 0 ? x.tip : x.name + ". " + x.tip) : x.name;
      return { id: pre + "t" + i, label: x.label || (row ? x.name + ": " + row : x.name), tip: tip, icon: x.icon, act: x.act || x.id, state: x.state, pressed: x.pressed, go: x.go, href: x.href };
    });
    var h = '<div class="sn-ract-zone sn-ract-zone--icons">' + (S && S.suggestionActions ? S.suggestionActions(icons, { label: row ? "Actions for " + row : "Actions" }) : "");
    if (kebab.length) {
      var dangerAt = -1; kebab.forEach(function (x, i) { if (x.danger) dangerAt = i; });
      if (dangerAt >= 0 && dangerAt !== kebab.length - 1) kebab.push(kebab.splice(dangerAt, 1)[0]);
      h += '<div class="sn-overflow-menu sn-ract-menu"><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-ract-kebab" id="' + pre + 'kb" aria-haspopup="menu" aria-expanded="false" aria-controls="' + pre + 'menu" aria-label="' + esc(row ? "More actions for " + row : "More actions") + '">' + icon("ellipsis-vertical") + "</button>" +
        '<div class="sn-overflow-menu__menu sn-ract-panel" role="menu" id="' + pre + 'menu" aria-labelledby="' + pre + 'kb" hidden>' + kebab.map(function (x, i) {
          var rid = x.reason ? pre + "r" + i : "";
          return (x.danger ? '<div class="sn-overflow-menu__sep" role="separator"></div>' : "") +
            '<button type="button" tabindex="-1" role="menuitem" class="sn-overflow-menu__item' + (x.danger ? " sn-overflow-menu__item--danger" : "") + '" data-act="' + esc(x.act || x.id) + '"' + (rid ? ' aria-disabled="true" aria-describedby="' + rid + '"' : "") + ">" +
            icon(x.danger ? "trash-2" : x.icon || "circle-dot", { size: 16 }) + '<span class="sn-overflow-menu__label"><span class="sn-overflow-menu__text">' + esc(x.name) + "</span>" + (rid ? '<span class="sn-overflow-menu__reason" id="' + rid + '">' + esc(x.reason) + "</span>" : "") + "</span></button>";
        }).join("") + "</div></div>";
    }
    return h + "</div>";
  }

  var rowMenusOn = false, rowMenuAct = null;
  function rowMenus(onAct) {
    if (onAct) rowMenuAct = onAct; if (rowMenusOn || typeof document === "undefined") return; rowMenusOn = true;
    function panelOf(kb) { return document.getElementById(kb.getAttribute("aria-controls")); }
    function items(p) { return Array.prototype.slice.call(p.querySelectorAll('[role="menuitem"]')); }
    function close(kb, back) { var p = panelOf(kb); if (p) p.hidden = true; kb.setAttribute("aria-expanded", "false"); if (back) kb.focus(); }
    function openKb() { return document.querySelector('.sn-ract-kebab[aria-expanded="true"]'); }
    document.addEventListener("click", function (e) {
      var kb = e.target.closest ? e.target.closest(".sn-ract-kebab") : null;
      if (kb) { var was = kb.getAttribute("aria-expanded") === "true", o = openKb(); if (o && o !== kb) close(o, false); if (was) { close(kb, true); return; }
        var p = panelOf(kb); if (!p) return; p.hidden = false; kb.setAttribute("aria-expanded", "true"); var f = items(p)[0]; if (f) f.focus(); return; }
      var it = e.target.closest ? e.target.closest('.sn-ract-panel [role="menuitem"]') : null;
      if (it) { var k = document.querySelector('.sn-ract-kebab[aria-controls="' + it.closest(".sn-ract-panel").id + '"]'); if (it.getAttribute("aria-disabled") === "true") return;
        close(k, true); if (rowMenuAct) rowMenuAct(it.getAttribute("data-act"), it, k); return; }
      var ok = openKb(); if (ok && !panelOf(ok).contains(e.target)) close(ok, false);
    });
    document.addEventListener("keydown", function (e) {
      var kb = openKb(); if (!kb) return; var p = panelOf(kb), it = items(p), i = it.indexOf(document.activeElement);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(kb, true); }
      else if (i < 0) return;
      else if (e.key === "ArrowDown") { e.preventDefault(); it[(i + 1) % it.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); it[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); it[it.length - 1].focus(); }
      else if (e.key === "Tab") close(kb, false);
    }, true);
  }

  function decisionViews(host, o) {
    o = o || {}; var scope = o.scope || document, page = o.page || "page", key = "sn-view:" + page, uid = "dv-" + page.replace(/[^\w-]/g, "");
    var views = (o.views || []).filter(function (v) { return v.id !== "everything"; }).concat([{ id: "everything", label: "Everything", hide: [] }]);
    var parts = o.parts || [], word = o.choose || "Choose columns";
    function findView(id) { for (var i = 0; i < views.length; i++) if (views[i].id === id) return views[i]; return null; }
    var saved = null; try { saved = JSON.parse(read(key) || "null"); } catch (e) { saved = null; }
    var state = saved && (saved.view === "custom" ? Array.isArray(saved.hidden) : findView(saved.view)) ? saved : { view: (o.start && findView(o.start) ? o.start : views[0].id) };
    function hiddenOf(st) { var v = st.view === "custom" ? null : findView(st.view); return (v ? v.hide || [] : st.hidden || []).filter(function (id) { for (var i = 0; i < parts.length; i++) if (parts[i].id === id && parts[i].fixed) return false; return true; }); }
    function sel(id) { return '[data-part~="' + String(id).replace(/"/g, "") + '"]'; }
    function apply(announce) {
      var hid = hiddenOf(state);
      parts.forEach(function (p) { var off = hid.indexOf(p.id) >= 0; Array.prototype.forEach.call(scope.querySelectorAll(sel(p.id)), function (el) { if (off) el.setAttribute("hidden", ""); else el.removeAttribute("hidden"); }); });
      Array.prototype.forEach.call(bar.querySelectorAll('[role="radio"]'), function (b, i) { var on = b.getAttribute("data-view") === state.view; b.setAttribute("aria-checked", on ? "true" : "false"); b.tabIndex = on || (state.view === "custom" && i === 0) ? 0 : -1; });
      Array.prototype.forEach.call(pop.querySelectorAll("input[data-part-toggle]"), function (c) { c.checked = hid.indexOf(c.getAttribute("data-part-toggle")) < 0; });
      count.textContent = (parts.length - hid.length) + "/" + parts.length;
      store(key, JSON.stringify(state.view === "custom" ? { view: "custom", hidden: hid } : { view: state.view }));
      if (announce) { live.textContent = ""; live.textContent = announce; }
      if (o.onChange) o.onChange({ view: state.view, hidden: hid.slice() });
    }
    var wrap = document.createElement("div"); wrap.className = "sn-decision-views"; wrap.setAttribute("data-page", page);
    wrap.innerHTML = '<span class="sn-decision-views__label" id="' + uid + '-l">' + esc(o.label || "View") + "</span>" +
      '<div class="sn-decision-views__bar" role="radiogroup" aria-labelledby="' + uid + '-l">' + views.map(function (v) {
        return '<button type="button" role="radio" class="sn-chip sn-decision-views__chip" data-view="' + esc(v.id) + '" aria-checked="false"' + (v.id === "everything" ? " data-everything" : "") + ">" + esc(v.label) + "</button>"; }).join("") + "</div>" +
      '<div class="sn-decision-views__choose"><button type="button" class="sn-btn sn-btn--sm sn-btn--quiet sn-decision-views__choose-btn" aria-expanded="false" aria-controls="' + uid + '-pop">' + icon(/column/i.test(word) ? "table-2" : "layout-grid", { size: 16 }) + "<span>" + esc(word) + '</span> <span class="sn-decision-views__count"></span></button>' +
      '<div class="sn-decision-views__pop" id="' + uid + '-pop" role="group" aria-label="' + esc(word) + '" hidden>' +
      [["Shown in most views", false], ["Optional", true]].map(function (g) {
        var list = parts.filter(function (p) { return !!p.optional === g[1]; }); if (!list.length) return "";
        return "<fieldset><legend>" + g[0] + "</legend>" + list.map(function (p) { return '<label class="sn-check"><input type="checkbox" data-part-toggle="' + esc(p.id) + '"' + (p.fixed ? " disabled" : "") + "> <span>" + esc(p.label) + (p.fixed ? ' <span class="sn-dim">(always shown)</span>' : "") + "</span></label>"; }).join("") + "</fieldset>";
      }).join("") + "</div></div>" +
      '<p class="sn-sr" role="status"></p>';
    host.appendChild(wrap);
    var bar = wrap.querySelector(".sn-decision-views__bar"), btn = wrap.querySelector(".sn-decision-views__choose-btn"), pop = wrap.querySelector(".sn-decision-views__pop"),
        count = wrap.querySelector(".sn-decision-views__count"), live = wrap.querySelector('[role="status"]');
    function pick(b) { if (!b) return; state = { view: b.getAttribute("data-view") }; apply("View: " + b.textContent); b.focus(); }
    bar.addEventListener("click", function (e) { pick(e.target.closest('[role="radio"]')); });
    bar.addEventListener("keydown", function (e) {
      var rs = Array.prototype.slice.call(bar.querySelectorAll('[role="radio"]')), i = rs.indexOf(document.activeElement); if (i < 0) return;
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (d) { e.preventDefault(); pick(rs[(i + d + rs.length) % rs.length]); }
      else if (e.key === "Home") { e.preventDefault(); pick(rs[0]); } else if (e.key === "End") { e.preventDefault(); pick(rs[rs.length - 1]); }
    });
    function close(back) { if (pop.hidden) return; pop.hidden = true; btn.setAttribute("aria-expanded", "false"); if (back) btn.focus(); }
    btn.addEventListener("click", function () { if (!pop.hidden) { close(true); return; } pop.hidden = false; btn.setAttribute("aria-expanded", "true"); var f = pop.querySelector("input:not([disabled])"); if (f) f.focus(); });
    pop.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(true); } });
    pop.addEventListener("change", function (e) {
      var c = e.target.closest("input[data-part-toggle]"); if (!c) return;
      var hid = hiddenOf(state).filter(function (id) { return id !== c.getAttribute("data-part-toggle"); }); if (!c.checked) hid.push(c.getAttribute("data-part-toggle"));
      var match = null; views.forEach(function (v) { var h = (v.hide || []).slice().sort().join("|"); if (!match && h === hid.slice().sort().join("|")) match = v.id; });
      state = match ? { view: match } : { view: "custom", hidden: hid }; apply((c.checked ? "Showing " : "Hiding ") + c.parentNode.textContent.trim());
    });
    document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !wrap.querySelector(".sn-decision-views__choose").contains(e.target)) close(false); });
    apply();
    return { el: wrap, get: function () { return { view: state.view, hidden: hiddenOf(state) }; },
      set: function (id) { if (findView(id)) { state = { view: id }; apply(); } },

      refresh: function () { apply(); },
      show: function (id, on) { var hid = hiddenOf(state).filter(function (x) { return x !== id; }); if (!on) hid.push(id); state = { view: "custom", hidden: hid }; apply(); } };
  }

  function findModule(k) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].key === k) return MODULES[i]; return null; }

  function goIcon(key, opts) {
    var m = findModule(key); if (!m) { if (window.console) console.warn("SongNodes.goIcon: no module \"" + key + "\"."); return ""; }
    var size = (opts && opts.size) || 18;
    return '<span class="sn-go sn-m-' + m.key + '" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true">' + icon(m.icon, { cls: "sn-go__glyph" }) + icon("external-link", { cls: "sn-go__badge" }) + "</span>";
  }

  function sourceLink(o) {
    var m = o.module ? findModule(o.module) : null, other = !!(m && !o.samePage);
    return '<a class="sn-link sn-link--src' + (m ? " sn-m-" + m.key : "") + '" href="' + esc(o.href) + '"' + (other ? ' target="_blank" rel="noopener"' : "") + ">" +
      (other ? goIcon(m.key) : "") + esc(o.text) + (other ? '<span class="sn-sr"> (opens in a new tab)</span>' : "") + "</a>";
  }

  function infoTip(o) {
    var id = esc(o.id), about = esc(o.about);
    var btn = '<button type="button" class="sn-infotip__btn" aria-label="' + about + '" aria-expanded="false" aria-controls="' + id + '"' + (o.panel ? ' aria-haspopup="dialog"' : ' aria-describedby="' + id + '"') + ">" + icon("info") + "</button>";
    if (o.panel) return '<span class="sn-infotip">' + btn + '<span class="sn-popover sn-infotip__panel" id="' + id + '" role="dialog" aria-label="' + esc(o.panel.title) + '" hidden><span class="sn-popover__head"><b class="sn-popover__title">' + esc(o.panel.title) + '</b><button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-infotip__close" aria-label="Close">' + icon("x") + "</button></span>" + o.panel.html + "</span></span>";
    return '<span class="sn-infotip">' + btn + '<span class="sn-tooltip sn-infotip__tip" id="' + id + '" role="tooltip" hidden>' + esc(o.text) + "</span></span>";
  }

  var infoTipsOn = false;
  function infoTips() {
    if (infoTipsOn || typeof document === "undefined") return; infoTipsOn = true;
    var open = null, timer = null, pending = null, showTimer = null, touch = false, shut = null, HOVER_DELAY = 500;
    function parts(w) { return [w.querySelector(":scope > .sn-infotip__btn"), w.querySelector(":scope > .sn-infotip__tip, :scope > .sn-infotip__panel")]; }
    function isPanel(w) { var t = parts(w)[1]; return !!t && t.classList.contains("sn-infotip__panel"); }
    function place(w) {
      var t = parts(w)[1], up = isPanel(w) ? "sn-popover--up" : "sn-infotip__tip--up", end = isPanel(w) ? "sn-popover--end" : "sn-infotip__tip--end";
      t.classList.remove(up, end);
      if (window.matchMedia && window.matchMedia("(max-width: 767.98px)").matches) return;

      var box = w.closest("dialog, .sn-dialog, .sn-side-sheet"), lim = box ? box.getBoundingClientRect() : null;
      var bottom = Math.min(window.innerHeight, lim ? lim.bottom : Infinity), right = Math.min(window.innerWidth, lim ? lim.right : Infinity), top = Math.max(0, lim ? lim.top : 0);
      var r = t.getBoundingClientRect(), b = w.getBoundingClientRect();
      if (r.bottom > bottom - 8 && b.top - r.height - 4 >= top + 8) t.classList.add(up);
      if (r.right > right - 8) t.classList.add(end);
    }
    function show(w, pin) {
      clearTimeout(showTimer); pending = null; shut = null;
      if (open && open !== w) hide(open, false);
      var p = parts(w); if (!p[1]) return;
      p[1].hidden = false; p[0].setAttribute("aria-expanded", "true"); w.dataset.pin = pin ? "1" : ""; open = w; place(w);
      if (isPanel(w)) { var c = p[1].querySelector(".sn-infotip__close"); if (c) c.focus(); }
    }
    function hide(w, refocus) {
      var p = parts(w); if (!p[1]) return;
      p[1].hidden = true; p[0].setAttribute("aria-expanded", "false"); w.dataset.pin = ""; if (open === w) open = null; if (refocus) p[0].focus();
    }
    document.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; if (open && !open.contains(e.target)) hide(open, false); }, true);
    document.addEventListener("click", function (e) {
      var x = e.target.closest(".sn-infotip .sn-infotip__close"); if (x) { hide(x.closest(".sn-infotip"), true); return; }
      var b = e.target.closest(".sn-infotip > .sn-infotip__btn"); if (!b) return;
      var w = b.parentNode; (open === w && (w.dataset.pin || isPanel(w))) ? hide(w, false) : show(w, true);
    });
    document.addEventListener("mouseover", function (e) {
      if (touch) return; var w = e.target.closest(".sn-infotip");
      if (!w || isPanel(w) || shut === w) return;
      if (open === w) { clearTimeout(timer); return; }
      if (pending !== w) { clearTimeout(showTimer); pending = w; showTimer = setTimeout(function () { show(w, false); }, HOVER_DELAY); }
    });
    document.addEventListener("mouseout", function (e) {
      if (touch) return; var w = e.target.closest(".sn-infotip");
      if (!w || w.contains(e.relatedTarget)) return;
      if (shut === w) shut = null;
      if (isPanel(w)) return;
      if (pending === w) { clearTimeout(showTimer); pending = null; }
      if (open === w && !w.dataset.pin) timer = setTimeout(function () { hide(w, false); }, 300);
    });
    document.addEventListener("focusin", function (e) {
      var w = e.target.closest(".sn-infotip");
      if (open && open !== w) hide(open, false);
      if (w && e.target === parts(w)[0] && !isPanel(w) && open !== w) show(w, false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (pending) { clearTimeout(showTimer); pending = null; }
      if (!open) return;
      e.preventDefault(); e.stopPropagation();
      var w = open, hovered = false; try { hovered = w.matches(":hover"); } catch (err) {}
      hide(w, w.contains(document.activeElement)); if (hovered) shut = w;
    }, true);
  }

  var dismissal = {
    key: function (page, fact) { return "sn-dismiss:" + page + ":" + fact; },
    isDismissed: function (page, fact) { var d = read(dismissal.key(page, fact)); return !!d && d === calendar.today(); },
    dismiss: function (page, fact) { store(dismissal.key(page, fact), calendar.today()); },
    restore: function (page, fact) { store(dismissal.key(page, fact), null); }
  };

  var toastState = { region: null, queue: [], current: null, timer: null, remaining: 0, started: 0, from: null, bound: false };
  function toastRegion() {
    var T = toastState;
    if (T.region && document.body.contains(T.region)) return T.region;
    var r = document.querySelector(".sn-toast__region[data-sn-toasts]") || document.querySelector(".sn-toast__region:empty");
    if (!r) { r = document.createElement("div"); r.className = "sn-toast__region"; document.body.appendChild(r); }
    r.setAttribute("data-sn-toasts", ""); r.setAttribute("role", "status"); r.setAttribute("aria-live", "polite"); r.setAttribute("aria-atomic", "false");
    if (!r.getAttribute("aria-label")) r.setAttribute("aria-label", "Notifications");
    T.region = r;
    if (!T.bound) {
      T.bound = true;
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && T.current && T.region && T.region.contains(document.activeElement)) { e.stopPropagation(); toastHide("dismiss"); } }, true);
    }
    return r;
  }
  function toastHtml(t, waiting) {
    return '<div class="sn-toast">' +
      '<span class="sn-toast__icon">' + icon("circle-check") + "</span>" +
      '<span class="sn-toast__text">' + (t.html != null ? t.html : esc(t.text)) + "</span>" +
      '<span class="sn-toast__queue"' + (waiting ? "" : " hidden") + ">+" + waiting + " more</span>" +
      (t.action && typeof t.onAction === "function" ? '<button class="sn-btn sn-btn--sm sn-toast__action" type="button" data-toast-action>' + esc(t.action) + "</button>" : "") +
      '<button class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-toast__close" type="button" aria-label="Dismiss notification" data-toast-close>' + icon("x") + "</button></div>";
  }
  function toastPause() { var T = toastState; if (T.timer) { clearTimeout(T.timer); T.timer = null; T.remaining -= Date.now() - T.started; } }
  function toastResume() { var T = toastState; if (!T.current || T.timer) return; T.started = Date.now(); T.timer = setTimeout(function () { toastHide("timeout"); }, Math.max(T.remaining, 1000)); }
  function toastShow() {
    var T = toastState; if (T.current || !T.queue.length) return;
    var region = toastRegion(), t = T.current = T.queue.shift();
    T.remaining = t.ms || (t.action && typeof t.onAction === "function" ? toast.DEFAULT_MS.action : toast.DEFAULT_MS.plain); T.from = null;
    region.innerHTML = toastHtml(t, T.queue.length);
    var el = region.firstChild;
    el.addEventListener("mouseenter", toastPause); el.addEventListener("mouseleave", function () { if (!el.contains(document.activeElement)) toastResume(); });
    el.addEventListener("focusin", function (e) { if (!T.from && e.relatedTarget && !el.contains(e.relatedTarget)) T.from = e.relatedTarget; toastPause(); });
    el.addEventListener("focusout", function (e) { if (!el.contains(e.relatedTarget)) toastResume(); });
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-toast-close]")) { toastHide("dismiss"); return; }
      if (e.target.closest("[data-toast-action]")) { var keep = false; try { keep = t.onAction() === false; } catch (err) { if (window.console) console.warn("SongNodes.toast: the action failed.", err); } if (!keep) toastHide("action"); }
    });
    toastResume();
  }
  function toastHide(why) {
    var T = toastState; clearTimeout(T.timer); T.timer = null;
    var t = T.current, region = T.region, el = region && region.firstChild;
    if (!t) return;
    if (!el) { T.current = null; if (t.done) t.done(why); toastShow(); return; }
    var hadFocus = el.contains(document.activeElement), from = T.from;
    el.setAttribute("data-leaving", "");
    setTimeout(function () {
      if (T.current !== t) return;
      region.innerHTML = ""; T.current = null;
      if (hadFocus && from && document.body.contains(from) && typeof from.focus === "function") from.focus();
      if (t.done) t.done(why);
      toastShow();
    }, 130);
  }

  function toast(o) {
    if (typeof document === "undefined") return null;
    var t = typeof o === "string" ? { text: o } : { text: o.text, html: o.html, action: o.action, onAction: o.onAction, ms: o.ms };
    if (o && (o.role === "alert" || o.kind === "warn" || o.kind === "bad" || o.kind === "error") && window.console) console.warn("SongNodes.toast: a toast is a confirmation only; say a failure or warning with an InlineMessage or a Banner.");
    var T = toastState, handle = { dismiss: function () { if (T.current === t) toastHide("dismiss"); else { var i = T.queue.indexOf(t); if (i >= 0) { T.queue.splice(i, 1); toastCount(); if (t.done) t.done("dismiss"); } } }, closed: null };
    if (typeof Promise === "function") handle.closed = new Promise(function (res) { t.done = res; });
    toastRegion();
    if (T.queue.length >= 3) { var old = T.queue.shift(); if (old.done) old.done("dropped"); }
    T.queue.push(t); toastCount(); toastShow();
    return handle;
  }
  function toastCount() { var T = toastState, q = T.current && T.region && T.region.querySelector(".sn-toast__queue"); if (q) { q.textContent = "+" + T.queue.length + " more"; q.hidden = !T.queue.length; } }
  toast.mount = function () { return toastRegion(); };

  toast.DEFAULT_MS = { plain: 4000, action: 8000 };

  window.SongNodes = {
    version: "2.7.0", DOMAIN_MAP: DOMAIN_MAP,
    locale: LOCALE, timeZone: TZ,
    modules: MODULES, module: function (k) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].key === k) return MODULES[i]; return null; },
    icons: ICONS, icon: icon, iconNames: Object.keys(ICONS),
    camelot: camelot, keyName: keyName, compat: compat, KEY_NAMES: KEY_NAMES,
    tier: tier, TIER_LABEL: TIER_LABEL, energyStep: energyStep, energyMove: energyMove, bpmStep: bpmStep,
    edgeBand: edgeBand, EDGE_BAND_LABEL: EDGE_BAND_LABEL, EDGE_CUTS_DEFAULT: EDGE_CUTS_DEFAULT, fitEdgeCuts: fitEdgeCuts, edgeVisibility: edgeVisibility, seatBox: seatBox, ringLayout: ringLayout, neighbourhood: neighbourhood,
    format: format, calendar: calendar, dateRange: dateRange, csv: csv, status: status, GLYPH: GLYPH,
    html: html, prefs: prefs, esc: esc, tracklistText: tracklistText, decisionViews: decisionViews, rowActions: rowActions, rowMenus: rowMenus,
    goIcon: goIcon, sourceLink: sourceLink, infoTip: infoTip, infoTips: infoTips, dismissal: dismissal, toast: toast
  };
})();


window.SN_LIVE = (function () {
  'use strict';
  var DEF_TOAST = null, ICON = function () { return ''; };

  function lvDG(area, e, name, what) { try { var D = window.SongNodes && window.SongNodes.diag; if (D && D.report) { D.report(area, e, { name: name, what: what, level: 'warn' }); return true; } } catch (x) {  } return false; }
  var LIMIT = 12,
    MARK_MS = 4000,
    FAILED_MS = 8000,
    PENDING_AFTER = 1000,
    DONE_MS = 4000,
    TRIES = 5,
    TRY_TIMEOUT = 10000,
    BACKOFF = 1000, BACKOFF_CAP = 16000,
    GONE_HOLD = 4000,
    GONE_MIN = 1000,
    STALL_MS = 60000,
    WAVE_PERIOD = 1600,
    FADE_IN = 160, FADE_OUT = 120, MARK_OUT = 400,
    EASE = 'cubic-bezier(.2,0,.38,.9)';

  function reduced() { var m = document.documentElement.getAttribute('data-motion'); if (m === 'full') return false; return m === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  function bump(e) { e._lcGen = (e._lcGen || 0) + 1; if (e._lcTimer) { clearTimeout(e._lcTimer); e._lcTimer = 0; } if (e._lcObs) { e._lcObs.disconnect(); e._lcObs = null; } return e._lcGen; }
  function live(e, g) { return e._lcGen === g && document.contains(e); }

  var inputWaiters = [];
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    document.addEventListener(t, function () { var w = inputWaiters; inputWaiters = []; w.forEach(function (f) { f(); }); }, { capture: true, passive: true });
  });
  function inView(r) { return r.bottom > 0 && r.top < (window.innerHeight || 0) && r.right > 0 && r.left < (window.innerWidth || 0) && r.height > 0; }
  function onScreen(e) { return inView(e.getBoundingClientRect()); }

  function whenSeen(e, g, cb) {
    var seen = false, input = false, fire = function () { if (seen && input && live(e, g)) { seen = input = false; cb(); } };
    inputWaiters.push(function () { if (!live(e, g)) return; input = true; fire(); });
    if ('IntersectionObserver' in window) {
      var o = new IntersectionObserver(function (en) {
        if (!document.contains(e)) { o.disconnect(); return; }
        if (en[0].isIntersecting) { o.disconnect(); if (e._lcObs === o) e._lcObs = null; seen = true; fire(); }
      }, { threshold: 0 });
      e._lcObs = o; o.observe(e);
    } else { seen = true; fire(); }
  }

  function glideMs(d) { return d < 48 ? 150 : d < 400 ? 240 : 400; }

  function els(root) {
    return Array.prototype.filter.call(root.querySelectorAll('[data-key]'), function (e) {
      for (var p = e.parentElement; p && p !== root; p = p.parentElement) if (p.hasAttribute('data-key')) return false;
      return true;
    });
  }
  function byKey(root, key) { var all = els(root); for (var i = 0; i < all.length; i++) if (all[i].dataset.key === String(key)) return all[i]; return null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function finish(root) {

    els(root).forEach(function (e) { if (e.getAnimations) e.getAnimations().forEach(function (a) { if (String(a.id).indexOf('sn-lc-') === 0) a.finish(); }); });
  }
  function snap(root) { var m = {}; els(root).forEach(function (e) { m[e.dataset.key] = { el: e, r: e.getBoundingClientRect() }; }); return m; }
  function anim(e, frames, ms, easing, id) {
    if (!e.animate) return null;
    var a = e.animate(frames, { duration: ms, easing: easing, fill: 'none' }); a.id = id; return a;
  }
  function done(a) { return new Promise(function (res) { if (!a) return res(); a.onfinish = a.oncancel = function () { res(); }; }); }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function flip(root, mutate, opts) {
    opts = opts || {};
    finish(root);
    var before = snap(root);
    mutate();
    var after = snap(root);
    var moves = [], adds = [];
    Object.keys(after).forEach(function (k) {
      var a = after[k], b = before[k];
      if (!b) { if (inView(a.r)) adds.push(a.el); return; }
      var dx = b.r.left - a.r.left, dy = b.r.top - a.r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (!inView(b.r) && !inView(a.r)) return;
      moves.push({ el: a.el, dx: dx, dy: dy });
    });
    var go = !opts.instant && !reduced() && moves.length + adds.length <= LIMIT;
    var list = [];
    if (go) {
      moves.forEach(function (m) {
        list.push(anim(m.el, [{ transform: 'translate(' + m.dx + 'px,' + m.dy + 'px)' }, { transform: 'none' }], glideMs(Math.sqrt(m.dx * m.dx + m.dy * m.dy)), EASE, 'sn-lc-move'));
      });
      adds.forEach(function (e) { list.push(anim(e, [{ opacity: 0 }, { opacity: 1 }], FADE_IN, 'ease-out', 'sn-lc-in')); });
    }
    return { moved: moves.map(function (m) { return m.el; }), added: adds, animated: go, finished: Promise.all(list.map(done)) };
  }

  function host(e) { return e.tagName === 'TR' ? (e.cells[0] || e) : e; }
  function dropTag(e) { var h = host(e), t = h.querySelector(':scope > .sn-lc-tag'); if (t) t.remove(); h.classList.remove('sn-lc-host'); }
  function clearMark(e) {
    if (!e) return;
    bump(e);
    e.classList.remove('sn-lc-remote', 'sn-lc-failed', 'sn-lc-pending', 'sn-lc-done', 'sn-lc-out');
    dropTag(e);
  }

  function mark(e, kind, words, ms, seen) {
    if (!e) return;
    clearMark(e);
    var g = e._lcGen;
    e.classList.add('sn-lc-' + kind);
    if (words) {
      var h = host(e); h.classList.add('sn-lc-host');
      var t = el('span', 'sn-lc-tag ' + kind, words); t.setAttribute('aria-hidden', 'true'); h.appendChild(t);
      e.title = words;
    }
    if (!ms) return;
    var fade = function () {
      if (!live(e, g)) return;
      if (reduced()) { clearMark(e); return; }
      e.classList.add('sn-lc-out'); e._lcTimer = setTimeout(function () { if (live(e, g)) clearMark(e); }, MARK_OUT);
    };
    var start = function () { e._lcTimer = setTimeout(fade, ms); };
    if (seen) whenSeen(e, g, start); else start();
  }

  var queue = [], qTimer = 0;
  function region() {
    var S = window.SongNodes; if (S && typeof S.sayRegion === 'function') return S.sayRegion();
    var r = document.querySelector('.sn-lc-say');
    if (!r) { r = el('p', 'sn-lc-say sn-sr'); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;
  }
  function say(text) {
    if (!text) return;
    queue.push(String(text).replace(/\.$/, '')); clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      var r = region(), msg = queue.join('. ') + '.'; queue = [];
      r.textContent = '';
      requestAnimationFrame(function () { r.textContent = msg; });
    }, 400);
  }

  function toast(opts, msg, action) {
    var tf = opts.toast || DEF_TOAST; if (tf) { try { tf(msg, 'warn', action); return; } catch (e) { lvDG('render', e, 'toast', 'the page message failed, the stack toast is shown'); } }
    var stack = document.querySelector('.sn-lc-toasts');
    if (!stack) { stack = el('div', 'sn-lc-toasts'); stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); }
    while (stack.children.length >= 3) stack.firstElementChild.remove();
    var t = el('div', 'sn-lc-toast'); t.setAttribute('role', 'alert');
    t.innerHTML = ICON('warning');
    t.appendChild(el('span', null, msg));
    if (action) {
      var b = el('button', 'sn-btn sn-btn--sm'); b.type = 'button';
      b.innerHTML = ICON('arrow-clockwise'); b.appendChild(document.createTextNode(action.label));
      b.addEventListener('click', function () { t.remove(); action.fn(); }); t.appendChild(b);
    }
    var x = el('button', 'sn-btn sn-btn--sm sn-lc-dismiss'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss'); x.title = 'Dismiss';
    x.innerHTML = ICON('x'); x.addEventListener('click', function () { t.remove(); }); t.appendChild(x);
    t.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') t.remove(); });
    stack.appendChild(t);
    var timer, held = false, arm = function () { clearTimeout(timer); timer = setTimeout(function () { if (!held) t.remove(); }, FAILED_MS); };
    t.addEventListener('mouseenter', function () { held = true; }); t.addEventListener('mouseleave', function () { held = false; arm(); });
    t.addEventListener('focusin', function () { held = true; }); t.addEventListener('focusout', function () { held = false; arm(); });
    arm();
  }

  function who(verb, by, at, on) { return verb + (on ? ' on ' + on : by ? ' by ' + by : '') + (at ? ' · ' + at : ''); }
  function summary(changes) {
    var by = {}, order = [];
    changes.forEach(function (c) { var k = (c.on ? c.on : (c.by || 'Another device')) + '\u0000' + (c.verb || 'Moved').toLowerCase(); if (!by[k]) { by[k] = 0; order.push(k); } by[k]++; });
    return order.map(function (k) { var p = k.split('\u0000'), n = by[k]; return p[1].charAt(0).toUpperCase() + p[1].slice(1) + ' ' + n + ' ' + (n === 1 ? 'item' : 'items') + ' (' + p[0] + ')'; }).join('. ');
  }

  var ownUntil = {};
  function noteOwn(key) { if (key == null || key === '') return; ownUntil[String(key)] = Date.now() + 60000; }
  function isOwn(key) { var t = ownUntil[String(key)]; return t != null && Date.now() < t; }
  function remote(root, mutate, changes, opts) {
    opts = opts || {}; changes = changes || [];
    var heard = changes.filter(function (c) { return !isOwn(c.key); });
    var res = flip(root, mutate, opts);
    heard.forEach(function (c) { mark(byKey(root, c.key), 'remote', who(c.verb || 'Moved', c.by, c.at, c.on), MARK_MS, true); });
    if (opts.say !== false && heard.length) say(opts.say || summary(heard));
    return res;
  }

  function backoff(n) { var d = Math.min(BACKOFF_CAP, BACKOFF * Math.pow(2, n - 1)); return d / 2 + Math.random() * d / 2; }
  function timed(p) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error('No answer from the SongNodes server')); }, TRY_TIMEOUT); Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); }); }); }
  function send(root, key, save, back, opts) {
    opts = opts || {};
    var tokens = root._lcSend || (root._lcSend = {}), token = {}; tokens[key] = token;
    var current = function () { return tokens[key] === token; };
    var showing = false;
    var t = setTimeout(function () { if (current() && !showing) { showing = true; mark(byKey(root, key), 'pending', 'Saving', 0); } }, PENDING_AFTER);
    function attempt(n) {
      if (!current()) return Promise.reject({ superseded: true });
      if (n > 1) { clearTimeout(t); showing = true; mark(byKey(root, key), 'pending', 'Saving · try ' + n + ' of ' + TRIES, 0); }
      if (opts.onTry) try { opts.onTry(n); } catch (e) { lvDG('live', e, 'onTry', 'the page try callback failed, the write goes on'); }
      return timed(Promise.resolve().then(save)).then(null, function (err) {
        if (!current()) throw { superseded: true };
        if (n >= TRIES) throw err;
        return wait(backoff(n)).then(function () { return attempt(n + 1); });
      });
    }
    return attempt(1).then(function (v) {
      clearTimeout(t);
      if (current()) {
        delete tokens[key];
        var e = byKey(root, key);
        if (showing && e) {
          mark(e, 'done', 'Saved', DONE_MS, false);
          var d = host(e).querySelector(':scope > .sn-lc-tag.done');
          if (d) d.insertAdjacentHTML('afterbegin', ICON('check'));
        } else clearMark(e);
      }
      return v;
    }, function (err) {
      clearTimeout(t);
      if (!current() || (err && err.superseded)) throw err;
      delete tokens[key];
      clearMark(byKey(root, key));
      flip(root, back, opts);
      mark(byKey(root, key), 'failed', opts.tag || 'Not saved: put back', FAILED_MS, false);
      toast(opts, opts.words || 'Couldn’t save the move after ' + TRIES + ' tries: it is back where it was.', opts.retry ? { label: 'Try again', fn: opts.retry } : null);
      throw err;
    });
  }

  function cancel(root) { root._lcSend = {}; }

  function generating(root, insert, opts) {
    opts = opts || {};
    var res = flip(root, insert, opts), e = byKey(root, opts.key);
    if (!e) return res;
    e.classList.add('sn-lc-gen'); e.setAttribute('aria-busy', 'true'); e.setAttribute('aria-disabled', 'true');
    var s = el('span', 'sn-sr sn-lc-gen-say', 'Generating: ' + (opts.label || 'new item')); host(e).appendChild(s);

    e.style.setProperty('--lc-phase', -(performance.now() % WAVE_PERIOD) + 'ms');
    e.classList.add('sn-lc-wave');
    clearTimeout(e._lcStall);
    e._lcStall = setTimeout(function () { if (document.contains(e) && e.classList.contains('sn-lc-gen')) failed(e, opts.fail || {}); }, STALL_MS);
    say('New ' + (opts.label || 'item') + ' arrived, generating');
    return res;
  }

  function filled(e, fill, opts) {
    opts = opts || {}; if (!e) return;
    clearTimeout(e._lcStall);
    e.classList.remove('sn-lc-wave');
    var h = e.getBoundingClientRect().height;
    fill();
    e.classList.remove('sn-lc-gen', 'sn-lc-genfail'); e.removeAttribute('aria-busy'); e.removeAttribute('aria-disabled');
    var s = e.querySelector('.sn-lc-gen-say'); if (s) s.remove();
    if (!reduced()) anim(e, [{ opacity: 0.35 }, { opacity: 1 }], FADE_IN, 'ease-out', 'sn-lc-fill');
    if (Math.abs(e.getBoundingClientRect().height - h) > 1 && !lvDG('render', null, opts.label || 'item', 'the filled item changed height (LVC-022)') && window.console) console.warn('SN_LIVE: the filled item changed height (LVC-022)', e);
    say(opts.say || ((opts.label || 'Item') + ' ready'));
  }

  function failed(e, opts) {
    opts = opts || {}; if (!e) return;
    clearTimeout(e._lcStall);
    e.classList.remove('sn-lc-wave', 'sn-lc-gen'); e.classList.add('sn-lc-genfail'); e.removeAttribute('aria-busy'); e.removeAttribute('aria-disabled');
    var line = el('div', 'sn-lc-failline'); line.setAttribute('role', 'alert');
    line.innerHTML = ICON('x-circle');
    line.appendChild(el('span', null, opts.words || 'Couldn’t generate this item.'));
    if (opts.retry) { var b = el('button', 'sn-btn sn-btn--sm'); b.type = 'button'; b.innerHTML = ICON('arrow-clockwise'); b.appendChild(document.createTextNode('Try again')); b.onclick = opts.retry; line.appendChild(b); }
    if (opts.remove) { var r = el('button', 'sn-btn sn-btn--sm'); r.type = 'button'; r.innerHTML = ICON('trash'); r.appendChild(document.createTextNode('Remove')); r.onclick = opts.remove; line.appendChild(r); }
    if (e.tagName === 'TR') { var n = e.cells.length || opts.cols || 1; e.innerHTML = ''; var td = el('td'); td.colSpan = n; td.appendChild(line); e.appendChild(td); }
    else { e.innerHTML = ''; e.appendChild(line); }
  }

  function remove(root, key, opts) {
    opts = opts || {};
    var e = typeof key === 'string' || typeof key === 'number' ? byKey(root, key) : key;
    if (!e) return Promise.resolve();
    clearMark(e);
    var g = e._lcGen;
    e.classList.add('sn-lc-gone'); e.inert = true; e.setAttribute('aria-disabled', 'true');
    if (opts.by || opts.on) {
      var words = who('Removed', opts.by, opts.at, opts.on), h = host(e); h.classList.add('sn-lc-host');
      var t = el('span', 'sn-lc-tag gone', words); t.setAttribute('aria-hidden', 'true'); h.appendChild(t);
      e.title = words;
      say(summary([{ by: opts.by, on: opts.on, verb: 'Removed' }]));
    }

    var until;
    if (opts.hold != null) until = Promise.all([typeof opts.hold === 'number' ? wait(opts.hold) : Promise.resolve(opts.hold), wait(GONE_MIN)]);
    else if (opts.by) until = new Promise(function (res) {
      inputWaiters.push(function () { if (!live(e, g)) return res(); if (onScreen(e)) setTimeout(res, GONE_HOLD); else res(); });
    });
    else until = wait(GONE_MIN);
    return until.then(function () {
      if (!document.contains(e) || e._lcGen !== g) return;
      var go = !reduced() && onScreen(e);
      return (go ? done(anim(e, [{ opacity: 1 }, { opacity: 0 }], FADE_OUT, 'ease-in', 'sn-lc-out')) : Promise.resolve()).then(function () {
        e.style.opacity = '0';
        return flip(root, function () { e.remove(); }).finished;
      });
    }, function () { restore(e); return 'undone'; });
  }

  function restore(e, opts) {
    if (!e) return;
    bump(e);
    e.classList.remove('sn-lc-gone'); e.inert = false; e.removeAttribute('aria-disabled'); e.style.opacity = '';
    var t = host(e).querySelector(':scope > .sn-lc-tag.gone'); if (t) { t.remove(); host(e).classList.remove('sn-lc-host'); e.removeAttribute('title'); }
    if (opts && opts.words) toast(opts, opts.words, opts.retry ? { label: 'Try again', fn: opts.retry } : null);
  }

  function motionToggle(b) {
    if (!b) return;
    var root = document.documentElement;
    function set(on) {
      if (on) root.setAttribute('data-motion', 'reduce'); else root.removeAttribute('data-motion');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      try { if (on) localStorage.setItem('motion', 'reduce'); else localStorage.removeItem('motion'); } catch (x) { lvDG('storage', x, 'motion', 'motion choice kept for this visit only'); }
    }
    set(root.getAttribute('data-motion') === 'reduce');
    b.addEventListener('click', function () { set(b.getAttribute('aria-pressed') !== 'true'); });
  }

  function insert(root, mutate, opts) { return flip(root, mutate, opts); }

  return { version: '1.1.0', source: 'LedgerSchedule LS_LIVE', setToast: function (f) { DEF_TOAST = f; }, setIcon: function (f) { ICON = f; }, flip: flip, remote: remote, noteOwn: noteOwn, isOwn: isOwn, send: send, cancel: cancel, generating: generating, filled: filled, failed: failed,
    remove: remove, restore: restore, insert: insert, motionToggle: motionToggle, mark: mark, clearMark: clearMark, say: say,
    reduced: reduced, limits: { LIMIT: LIMIT, MARK_MS: MARK_MS, FAILED_MS: FAILED_MS, PENDING_AFTER: PENDING_AFTER, DONE_MS: DONE_MS, TRIES: TRIES, TRY_TIMEOUT: TRY_TIMEOUT,
      BACKOFF: BACKOFF, BACKOFF_CAP: BACKOFF_CAP, GONE_HOLD: GONE_HOLD, GONE_MIN: GONE_MIN, STALL_MS: STALL_MS, WAVE_PERIOD: WAVE_PERIOD } };
})();

(function () {
  "use strict";
  var SN_LIVE = window.SN_LIVE; if (!SN_LIVE) return;

  var ICONS = { warning: 'triangle-alert', 'arrow-clockwise': 'refresh-cw', 'x-circle': 'circle-x', trash: 'trash-2' };
  SN_LIVE.setIcon(function (n) { var S = window.SongNodes; return S && typeof S.icon === 'function' ? S.icon(ICONS[n] || n, { size: 16 }) : ''; });
  var queues = new WeakMap();
  function busy(root) { return !!(root.matches(":hover") || root.querySelector(":focus") || root.querySelector("[aria-grabbed=true], .sn-dnd--dragging, [data-dragging]")); }
  function flush(root) { var q = queues.get(root); if (!q || !q.items.length) return; var items = q.items; q.items = []; items.forEach(function (a) { SN_LIVE.remote(root, a.mutate, a.changes, a.opts); }); }
  function remote(root, mutate, changes, opts) {
    opts = opts || {};
    if (!busy(root)) return SN_LIVE.remote(root, mutate, changes, opts);
    var q = queues.get(root);
    if (!q) { q = { items: [] }; queues.set(root, q); root.addEventListener("pointerleave", function () { if (!busy(root)) flush(root); }); root.addEventListener("focusout", function () { setTimeout(function () { if (!busy(root)) flush(root); }, 0); }); }
    q.items.push({ mutate: mutate, changes: changes, opts: opts });
    if (opts.onQueued) opts.onQueued(q.items.length, function () { flush(root); });
    return { queued: true };
  }
  var api = {}; for (var k in SN_LIVE) api[k] = SN_LIVE[k];

  function inline(root) {
    return function (msg, kind, action) {
      var after = root.closest('table') || root;
      var box = after.nextElementSibling && after.nextElementSibling.classList.contains('sn-lc-said') ? after.nextElementSibling : null;
      if (!box) { box = document.createElement('p'); box.className = 'sn-inline-message sn-lc-said'; after.insertAdjacentElement('afterend', box); }
      box.setAttribute('data-status', 'warn'); box.setAttribute('role', 'alert'); box.textContent = '';
      var words = document.createElement('span'); words.textContent = msg + ' '; box.appendChild(words);
      if (action) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'sn-btn sn-btn--sm sn-inline-message__action'; b.textContent = action.label;
        b.addEventListener('click', function () { box.remove(); action.fn(); }); box.appendChild(b);
      }
    };
  }
  function send(root, key, save, back, opts) { opts = opts || {}; if (!opts.toast) opts.toast = inline(root); return SN_LIVE.send(root, key, save, back, opts); }
  function remove(root, key, opts) { opts = opts || {}; if (!opts.toast) opts.toast = inline(root); return SN_LIVE.remove(root, key, opts); }
  api.send = send; api.remove = remove;
  api.remote = remote; api.queued = function (root) { var q = queues.get(root); return q ? q.items.length : 0; }; api.flush = flush;
  window.SongNodes = window.SongNodes || {}; window.SongNodes.live = api;
})();


(function () {
  'use strict';
  var S = window.SongNodes = window.SongNodes || {};
  if (S.say && S.sayRegion) return;
  function shown(e) { return e.getClientRects().length > 0 && !e.closest('[inert], [hidden]'); }
  function modal(e) {
    if (e.tagName === 'DIALOG') { try { return e.open && e.matches(':modal'); } catch (x) { return e.open && e.getAttribute('aria-modal') === 'true'; } }
    return e.getAttribute('aria-modal') === 'true';
  }

  function layer() {
    var all = Array.prototype.filter.call(document.querySelectorAll('dialog[open], [aria-modal="true"]'), function (e) { return modal(e) && shown(e); });
    return all.length ? all[all.length - 1] : null;
  }
  function make(host, cls) {
    var r = document.createElement('p'); r.className = cls; r.setAttribute('aria-live', 'polite'); r.setAttribute('data-sn-say', ''); host.appendChild(r); return r;
  }
  function sayRegion() {
    var top = layer();
    if (top) return top.querySelector(':scope [data-sn-say][data-sn-layer]') || (function () { var r = make(top, 'sn-sr sn-say'); r.setAttribute('data-sn-layer', ''); return r; })();
    var page = Array.prototype.filter.call(document.querySelectorAll('.sn-lc-say'), function (e) { return !e.hasAttribute('data-sn-layer') && !e.closest('dialog, [aria-modal="true"]'); })[0];
    return page || make(document.body, 'sn-lc-say sn-sr');
  }
  function say(text) {
    if (!text) return;
    try { var r = sayRegion(); r.textContent = ''; setTimeout(function () { r.textContent = String(text); }, 30); } catch (e) {  }
  }
  S.say = say; S.sayRegion = sayRegion;
})();


(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  if (SN.diag) return;
  SN.diag = (function () {
  var LIM = { BUFFER: 300, REPEAT: 5, REPEAT_MS: 60000, LONGTASK: 200, MSG: 160, VAL: 80 };
  var KEYS = ['name', 'count', 'ms', 'type', 'code', 'why', 'attempt'];
  var PATH = /(^|[\s"'(,;=])(?:[a-z][\w+.-]*:\/\/|[A-Za-z]:[\\/]|\\\\|\/(?=[^\s"'<>()\\/]+[\\/]))(?:[^\s"'<>()\\/]*[\\/])*([^\s"'<>()\\/?#]*)(?:[?#][^\s"'<>()]*)?/g;

  var QUOTED = /"[^"]*"|\u201c[^\u201d]*\u201d/g, SECRET = /\b(access_token|refresh_token|token|api[_-]?key|key|secret|password|authorization)\s*[=:]\s*[^\s,;&}]+/gi,
    BEARER = /\bBearer\s+\S+/gi, TOKEN = /\b(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{20,}\b(?!\.[a-z0-9]{2,5}(?![\w.-]))/g;
  var buf = [], rep = {}, reps = 0, cfg = {}, t0 = Date.now(), doc = document;
  function meta(n) { var m = doc.querySelector('meta[name="sn-' + n + '"]'); return (m && m.content) || ''; }
  function conf(n, d) { return String(cfg[n] || meta(n) || d).replace(/\s+/g, '-'); }
  function leaf(u) { return String(u || '').split(/[?#]/)[0].split(/[\\/]/).pop(); }
  function scrub(s, n) { s = String(s == null ? '' : s).replace(QUOTED, '[text]').replace(BEARER, 'Bearer [hidden]').replace(SECRET, '$1=[hidden]').replace(PATH, '$1$2').replace(TOKEN, '[hidden]').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function ms() { return Math.round(performance.now()); }
  function put(level, text, ctx, now) {
    var a = [], i, v;
    for (i = 0; ctx && i < KEYS.length; i++) { v = ctx[KEYS[i]]; if (v != null && v !== '') a.push(KEYS[i] + ': ' + (typeof v === 'number' ? v : scrub(v, LIM.VAL))); }
    var line = '[SN ' + conf('page', 'page') + ' ' + conf('build', 'nobuild') + '] ' + level + ' ' + text + (a.length ? ' {' + a.join(', ') + '}' : '');
    buf.push({ t: now - t0, level: level, line: line }); if (buf.length > LIM.BUFFER) buf.shift();
    if (window.console && console[level]) console[level](line);
  }
  function log(level, area, msg, ctx) {
    try {
      var now = Date.now(), text = area + ': ' + scrub(msg, LIM.MSG), k = level + ' ' + text, r = rep[k];
      if (!r || now - r.t > LIM.REPEAT_MS) {
        if (r && r.n > LIM.REPEAT) put('debug', text, { count: r.n - LIM.REPEAT, why: 'repeats not shown' }, now);
        if (!r && ++reps > 500) { rep = {}; reps = 1; }
        r = rep[k] = { t: now, n: 0 };
      }
      if (++r.n <= LIM.REPEAT) put(level, text, ctx, now);
    } catch (e) {  }
  }

  function report(area, err, ctx) {
    try {
      ctx = ctx || {}; var c = {}, i, fs = area === 'api' || area === 'service' || area === 'storage', o = err && typeof err === 'object';
      for (i in ctx) c[i] = ctx[i];
      if (o && c.type == null) c.type = err.name || (err.offline ? 'Away' : err.refused ? 'Refused' : err.unanswered ? 'Unanswered' : 'Error');
      if (o && c.code == null && err.code != null) c.code = err.code;
      log(ctx.level === 'warn' ? 'warn' : 'error', area,
        ctx.what || (!fs && (typeof err === 'string' ? err : o && err.message)) || (err ? c.type || 'failed' : 'no result'), c);
    } catch (e) {  }
  }
  function step(area, name, t, count) { log('debug', area, name, { ms: t, count: count }); }
  function mark(name, ctx) { log('debug', (ctx && ctx.area) || 'start', name, { ms: ctx && ctx.ms != null ? ctx.ms : ms(), count: ctx && ctx.count }); }
  function time(area, name) { var a = performance.now(); return function (count) { step(area, name, Math.round(performance.now() - a), count); }; }
  function entries() { return buf.slice(); }
  function dump() {
    var when = '';
    try { when = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(/,/g, ''); } catch (e) {  }
    return ['SongNodes diagnostics · ' + conf('page', 'page') + ' · build ' + conf('build', 'nobuild') + ' · design system ' + conf('ds', SN.version || 'not stated') + ' · ' + buf.length + ' lines · ' + when + ' Melbourne']
      .concat(buf.map(function (e) { return '+' + e.t + ' ms ' + e.line; })).join('\n');
  }

  function copy() {
    var text = dump();
    function old() {
      try { var t = doc.createElement('textarea'); t.value = text; t.setAttribute('aria-hidden', 'true'); t.className = 'sn-sr'; doc.body.appendChild(t); t.select(); var ok = doc.execCommand('copy'); t.remove(); return !!ok; } catch (e) { return false; }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, old); } catch (e) {  }
    return Promise.resolve(old());
  }
  try {
    window.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t !== window && t.tagName) log(t.hasAttribute('data-fallback') ? 'warn' : 'error', 'resource', 'did not load', { name: leaf(t.src || t.href), type: t.tagName.toLowerCase() });
      else log('error', 'script', (e.error && e.error.message) || e.message || 'script error', { name: leaf(e.filename) + (e.lineno ? ':' + e.lineno : ''), type: e.error && e.error.name });
    }, true);
    window.addEventListener('unhandledrejection', function (e) { report('promise', e.reason || 'rejected with no reason'); });
    doc.addEventListener('securitypolicyviolation', function (e) { log('error', 'resource', 'blocked by the page security policy', { name: leaf(e.blockedURI), type: e.violatedDirective }); });
    if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingerror', function (e) { (e.fontfaces || []).forEach(function (f) { log('error', 'resource', 'font did not load', { name: f.family, type: 'font' }); }); });
    if (window.PerformanceObserver) {
      try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.duration > LIM.LONGTASK) log('warn', 'longtask', 'main thread busy', { ms: Math.round(x.duration) }); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {  }
      try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.name === 'first-contentful-paint') mark('first paint', { ms: Math.round(x.startTime) }); }); }).observe({ type: 'paint', buffered: true }); } catch (e) {  }
    }
    window.addEventListener('load', function () {
      mark('loaded');
    });
    mark('start');
  } catch (e) {  }
  return { version: '1.0.0', source: 'LedgerSchedule BA_DIAG', config: function (o) { for (var k in o) cfg[k] = o[k]; }, mark: mark, step: step, time: time,
    debug: function (area, msg, ctx) { log('debug', area, msg, ctx); }, warn: function (area, msg, ctx) { log('warn', area, msg, ctx); },
      error: function (area, msg, ctx) { log('error', area, msg, ctx); }, report: report, entries: entries, dump: dump, copy: copy, limits: LIM };
  })();
})();


(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  var LV = (SN.live && SN.live.limits) || {};
  var TRIES = LV.TRIES || 5, TRY_TIMEOUT = LV.TRY_TIMEOUT || 10000, BACKOFF = LV.BACKOFF || 1000, BACKOFF_CAP = LV.BACKOFF_CAP || 16000;

  var BUDGET = { PAINT: 1000, BUSY: 100, TASK: 50, SLICE: 30, WAITING_AFTER: LV.PENDING_AFTER || 1000, SAVED_MS: 1200 };
  var LANES = ['api', 'spotify', 'tidal', 'storage'];
  var TARGET = { api: 'SongNodes', spotify: 'Spotify', tidal: 'TIDAL', storage: 'browser storage' };
  var t0 = 0;
  var stats = { firstPaint: null, steps: [], longest: 0, busy: [], saves: 0, failed: 0, kept: 0 };
  var hooks = { queued: [], sending: [], attempt: [], passed: [], waiting: [], saved: [], kept: [], fail: [], step: [], setting: [] };
  var TOAST = null;

  var REFUSAL = /^(NotAllowedError|SecurityError|NoModificationAllowedError|QuotaExceededError)$/;
  function offline() { try { return navigator.onLine === false; } catch (e) { return false; } }
  function whyOf(err) {
    if (err && err.refused) return 'refused';
    if (err && (err.offline || err.unreachable)) return 'away';
    if (err && REFUSAL.test(err.name || '')) return 'refused';
    if (offline()) return 'away';
    return err && err.unanswered ? 'unanswered' : 'failed';
  }
  function now() { return performance.now() - t0; }
  function diag() { return SN.diag || null; }
  function emit(k, x) { (hooks[k] || []).forEach(function (f) { try { f(x); } catch (e) {  } }); }
  function on(k, f) { if (!hooks[k]) return function () {}; hooks[k].push(f); return function () { var i = hooks[k].indexOf(f); if (i >= 0) hooks[k].splice(i, 1); }; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function yieldNow() {
    if (window.scheduler && typeof window.scheduler.yield === 'function') return window.scheduler.yield();
    return new Promise(function (r) { var c = new MessageChannel(); c.port1.onmessage = function () { r(); }; c.port2.postMessage(0); });
  }

  function afterPaint() {
    return new Promise(function (r) {
      var done = false, go = function () { if (!done) { done = true; setTimeout(r, 0); } };
      requestAnimationFrame(function () { requestAnimationFrame(go); }); setTimeout(go, document.visibilityState === 'hidden' ? 0 : BUDGET.PAINT);
    });
  }
  if (window.PerformanceObserver) {
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.duration > stats.longest) stats.longest = e.duration; }); })
      .observe({ type: 'longtask', buffered: true }); } catch (e) {  }
  }

  function start(steps) {
    return afterPaint().then(function () {
      if (stats.firstPaint == null) stats.firstPaint = Math.round(now());
      var p = Promise.resolve();
      (steps || []).forEach(function (s) {
        p = p.then(function () {
          var a = now();
          return Promise.resolve().then(function () { return s.run(); }).then(function (v) {
            var r = { name: s.name, ms: Math.round(now() - a) }; stats.steps.push(r); emit('step', r);
            var d = diag(); if (d) d.step('start', s.name, r.ms);
            return yieldNow().then(function () { return v; });
          }, function (err) {
            var r = { name: s.name, ms: Math.round(now() - a), error: err }; stats.steps.push(r); emit('fail', { area: 'start', name: s.name, error: err });
            var d = diag(); if (d) d.report('start', err, { name: s.name });
            if (s.fail) s.fail(err); else throw err;
          });
        });
      });
      return p;
    });
  }

  function chunk(list, fn, o) {
    var i = 0, n = list.length, slice = (o && o.slice) || BUDGET.SLICE;
    function more() {
      var a = performance.now();
      while (i < n) { fn(list[i], i); i += 1; if (performance.now() - a >= slice) break; }
      var d = performance.now() - a; if (d > stats.longest) stats.longest = d;
      if (o && o.progress) try { o.progress(i, n); } catch (e) {  }
      return i < n ? yieldNow().then(more) : Promise.resolve(n);
    }
    return more();
  }

  function region() {
    var r = document.querySelector('[data-save-say]');
    if (!r) { r = el('div', 'sn-sr'); r.setAttribute('data-save-say', ''); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    return r;
  }
  function announce(text) {
    if (typeof SN.say === 'function') { SN.say(text); return; }
    try { var r = region(); r.textContent = ''; setTimeout(function () { r.textContent = text; }, 30); } catch (e) {  }
  }
  function anchorOf(o) { var a = o.near || o.button; return a && a.isConnected ? a : null; }
  function saidAt(a) { var n = a && a.nextElementSibling; return n && n.classList && n.classList.contains('sn-save-said') ? n : null; }
  function unsay(o) { var a = anchorOf(o), box = saidAt(a); if (box) box.remove(); }

  function say(o, alert, text, action) {
    var a = anchorOf(o);
    if (!a) { announce(text); return null; }
    var box = saidAt(a);
    if (!box) { box = el('p', 'sn-inline-message sn-save-said'); a.insertAdjacentElement('afterend', box); }
    box.setAttribute('data-status', 'warn'); box.setAttribute('role', alert ? 'alert' : 'status'); box.textContent = '';
    var words = el('span', null, text + ' '); box.appendChild(words);
    if (o.source && SN.sourceLink) { var s = el('span'); s.innerHTML = SN.sourceLink(o.source); words.appendChild(s.firstChild); words.appendChild(document.createTextNode(' ')); }
    if (action) {
      var b = el('button', 'sn-btn sn-btn--sm sn-inline-message__action', action.label); b.type = 'button';
      b.addEventListener('click', function () { box.remove(); action.fn(); }); box.appendChild(b);
    }
    var x = el('button', 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-inline-message__dismiss'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss');
    x.innerHTML = SN.icon ? SN.icon('x') : ''; if (!SN.icon) x.textContent = 'Dismiss';
    x.addEventListener('click', function () { box.remove(); if (o.button && o.button.isConnected) o.button.focus(); }); box.appendChild(x);
    return box;
  }

  function busy(b, state) {
    if (!b) return;
    var icon = b.classList.contains('sn-btn--icon');
    if (state) {
      if (b._snTick) unsaved(b);
      if (b._snLabel == null) { b._snLabel = b.innerHTML; b._snN = 0; b.style.minWidth = b.offsetWidth + 'px'; }
      if (state === true) b._snN += 1;
      b.setAttribute('aria-busy', 'true');
      b.innerHTML = '<span class="sn-spinner" aria-hidden="true"></span>' + (icon ? '' : state === 'waiting' ? 'Still saving' : 'Saving');
    } else if (b._snLabel != null) {
      b._snN -= 1;
      if (b._snN <= 0) { b.innerHTML = b._snLabel; b._snLabel = null; b.removeAttribute('aria-busy'); b.style.minWidth = ''; }
    }
  }

  function unsaved(b) {
    clearTimeout(b._snTick); b._snTick = 0; b.classList.remove('is-saved');
    var c = b.querySelector(':scope > .sn-btn__saved'); if (c) { if (b._snTickWas) c.replaceWith(b._snTickWas); else c.remove(); }
    b._snTickWas = null;
  }
  function savedMark(b) {
    if (!b || !b.isConnected || b._snLabel != null) return;
    if (b._snTick) unsaved(b);
    var lead = b.firstElementChild && b.firstElementChild.matches('svg, .sn-icon') && !b.firstElementChild.classList.contains('sn-spinner') ? b.firstElementChild : null;
    var h = document.createElement('span'); h.innerHTML = SN.icon ? SN.icon('check', { size: 16 }) : '';
    var tick = h.firstElementChild;
    if (tick) {
      tick.classList.add('sn-btn__saved');
      if (lead) { b._snTickWas = lead; lead.replaceWith(tick); } else { b._snTickWas = null; b.insertBefore(tick, b.firstChild); }
    }
    void b.offsetWidth; b.classList.add('is-saved');
    b._snTick = setTimeout(function () { unsaved(b); }, BUDGET.SAVED_MS);
  }

  var lanes = {}, running = {}, seq = 0;

  function uid() {
    try { if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID(); } catch (e) {  }
    return 'sn-' + Date.now().toString(36) + '-' + (seq + 1).toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }
  function laneOf(o) { return o && o.lane != null && o.lane !== '' ? String(o.lane) : 'api'; }
  function backoff(n) { var d = Math.min(BACKOFF_CAP, BACKOFF * Math.pow(2, n - 1)); return d / 2 + Math.random() * d / 2; }
  function timed(p, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { var e = new Error('No answer'); e.unanswered = true; rej(e); }, ms || TRY_TIMEOUT);
      Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); });
    });
  }

  function info(job, more) {
    var x = { id: job.id, uid: job.uid, lane: job.lane, key: job.o.key, name: job.o.name || 'save', label: job.o.label || 'the change', state: job.state, quiet: !!job.o.quiet }, k;
    for (k in more) if (Object.prototype.hasOwnProperty.call(more, k)) x[k] = more[k];
    return x;
  }

  function save(o) {
    o = o || {};
    var a = performance.now(), lane = laneOf(o), job = { id: ++seq, uid: (o.uid != null && o.uid !== '') ? String(o.uid) : uid(), lane: lane, o: o, state: 'queued' };
    if (!o.quiet) { unsay(o); busy(o.button, true); }
    stats.busy.push(Math.round(performance.now() - a)); stats.saves += 1;
    job.done = new Promise(function (res, rej) { job.res = res; job.rej = rej; });
    job.done.catch(function () {  });
    (lanes[lane] || (lanes[lane] = [])).push(job); emit('queued', info(job));
    if (!running[lane]) setTimeout(function () { pump(lane); }, 0);
    return job;
  }

  function again(job) {
    var o = job.o, c = {}, k;
    if (o.retry) return o.retry(job.uid);
    for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k];
    c.uid = job.uid; return save(c);
  }
  function pump(lane) {
    lane = lane || 'api'; var q = lanes[lane];
    if (running[lane] || !q || !q.length) return;
    running[lane] = true;
    var job = q.shift(), o = job.o, w = o.words || {}, label = o.label || 'the change', who = TARGET[lane] || 'the service', sent = false;
    var deadline = o.timeout > 0 ? +o.timeout : 0, tries = deadline ? 1 : TRIES;
    job.state = 'sending'; emit('sending', info(job));

    function free() { if (job.freed) return; job.freed = true; running[lane] = false; setTimeout(function () { pump(lane); }, 0); }
    var slow = setTimeout(function () {
      if (job.state !== 'sending') return;
      if (!o.quiet) { busy(o.button, 'waiting'); announce('Still saving ' + label); }
      emit('waiting', info(job, { passed: sent }));
    }, BUDGET.WAITING_AFTER);
    var ctx = { passed: function () { if (!sent) { sent = true; emit('passed', info(job)); } }, attempt: 1, id: job.uid, lane: lane, tries: tries, timeout: deadline || TRY_TIMEOUT };
    function attempt(n) {
      ctx.attempt = n; if (n > 1) emit('attempt', info(job, { attempt: n, tries: tries }));
      return timed(Promise.resolve().then(function () { return o.run(ctx); }), deadline || TRY_TIMEOUT).then(null, function (err) {
        if ((err && err.refused) || whyOf(err) === 'away' || n >= tries) throw err;
        return wait(backoff(n)).then(function () { return attempt(n + 1); });
      });
    }
    attempt(1).then(function (v) {
      job.state = 'saved'; clearTimeout(slow);
      if (!o.quiet) {
        busy(o.button, false); unsay(o); savedMark(o.button);
        var text = w.saved || ('Saved ' + label);
        if (TOAST) { try { TOAST(text); } catch (e) { announce(text); } } else announce(text);
      }
      emit('saved', info(job, { attempt: ctx.attempt })); free(); job.res(v);
    }, function (err) {
      var why = whyOf(err), n = ctx.attempt, d = diag(), name = lane + ' ' + (o.name || 'save'); clearTimeout(slow); if (!o.quiet) busy(o.button, false);
      if (why === 'away') {
        job.state = 'kept'; stats.kept += 1;
        if (!o.quiet) say(o, false, w.kept || ('Kept on this device: ' + label + ' will be saved when ' + (offline() ? 'you are back online' : who + ' can be reached again') + '.'));
        if (d) d.report('save-queue', err, { name: name, type: err && err.name && err.name !== 'Error' ? err.name : 'Away', why: why, level: 'warn', what: 'kept, will be sent when the service is back' });
        emit('kept', info(job, { area: 'save-queue', why: why, attempt: n, error: err })); free(); job.rej(err); return;
      }
      job.state = 'failed'; stats.failed += 1;
      var gone = why === 'refused' ? who + ' refused it' : why === 'unanswered' ? (deadline ? 'no answer from ' + who + ' in ' + Math.ceil(deadline / 1000) + ' s' : 'no answer from ' + who + ' after ' + tries + ' tries') : 'it could not be saved';
      if (!o.quiet) say(o, true, w.failed || ('Couldn’t save ' + label + ': ' + gone + '. Nothing was lost on this page.'), { label: 'Try again', fn: function () { again(job); } });
      if (d) d.report('save-queue', err, { name: name, why: why, attempt: n });
      emit('fail', info(job, { area: 'save-queue', why: why, attempt: n, error: err })); free(); job.rej(err);
    }).then(free, free);
  }

  function pending(lane) {
    var n = 0, k;
    if (lane !== undefined) { k = laneOf({ lane: lane }); return (lanes[k] ? lanes[k].length : 0) + (running[k] ? 1 : 0); }
    for (k in lanes) if (Object.prototype.hasOwnProperty.call(lanes, k)) n += lanes[k].length + (running[k] ? 1 : 0);
    return n;
  }

  var mem = {}, told = {};
  function setting(key, value) {
    var v = value == null ? null : String(value);
    try {
      if (v == null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, v);
      delete mem[key]; return true;
    } catch (err) {
      mem[key] = v;
      if (!told[key]) {
        told[key] = 1; var d = diag();
        if (d) d.report('storage', err, { name: key + ' setting', why: 'refused', level: 'warn', what: 'storage refused the view setting: kept for this visit only' });
        emit('setting', { key: key, kept: true, error: err });
      }
      return false;
    }
  }
  function settingValue(key) {
    if (Object.prototype.hasOwnProperty.call(mem, key)) return mem[key];
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  save.version = '1.1.0'; save.source = 'LedgerSchedule LS_QUICK';
  save.start = start; save.chunk = chunk; save.yield = yieldNow; save.afterPaint = afterPaint;
  save.again = again; save.pending = pending; save.on = on; save.whyOf = whyOf;
  save.setting = setting; save.settingValue = settingValue;
  save.toast = function (text) {
    var f = TOAST || (typeof SN.toast === 'function' ? function (t) { SN.toast({ text: t }); } : null);
    if (f) { try { f(text); return; } catch (e) {  } } announce(text);
  };
  save.setToast = function (f) { TOAST = typeof f === 'function' ? f : null; };
  save.stats = function () { return JSON.parse(JSON.stringify(stats)); };
  save.budget = BUDGET; save.lanes = LANES.slice();
  save.limits = { TRIES: TRIES, TRY_TIMEOUT: TRY_TIMEOUT, BACKOFF: BACKOFF, BACKOFF_CAP: BACKOFF_CAP };
  save.save = save;
  SN.save = save;
})();


(function () {
  'use strict';
  var S = window.SongNodes = window.SongNodes || {};

  function Q() { return S.save || null; }
  function lim() {
    var a = (Q() && Q().limits) || {}, b = (S.live && S.live.limits) || {};
    return { TRIES: a.TRIES || b.TRIES || 5, TRY_TIMEOUT: a.TRY_TIMEOUT || b.TRY_TIMEOUT || 10000, BACKOFF: a.BACKOFF || b.BACKOFF || 1000, BACKOFF_CAP: a.BACKOFF_CAP || b.BACKOFF_CAP || 16000 };
  }
  var LV = (S.live && S.live.limits) || {};
  var BUDGET = { ACK: 100, EVENT: 200, MARK_AFTER: LV.PENDING_AFTER || 1000, SAVED_MS: LV.MARK_MS || 4000, UNDO_MS: LV.FAILED_MS || 8000, RESEND: 30000, KEPT_GROUP: 400, TYPING: 150, CLS: 0.1, MAX_SK: 12, COUNT_AFTER: 10000 };
  var stats = { edits: 0, written: 0, putBack: 0, kept: 0, refused: 0, lazy: 0, lazySeen: 0, lazyIdle: 0, cls: 0, worstEvent: 0, unkept: 0 };
  var hooks = { change: [], fail: [], written: [] };
  function emit(k, x) { (hooks[k] || []).forEach(function (f) { try { f(x); } catch (e) {  } }); }
  function on(k, f) { if (hooks[k]) hooks[k].push(f); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(name) { var h = el('span'); h.innerHTML = typeof S.icon === 'function' ? S.icon(name, { size: 16 }) : ''; return h.firstChild; }
  function btn(label, ic, fn, cls) { var b = el('button', cls || 'sn-btn sn-btn--sm'); b.type = 'button'; var i = ic ? icon(ic) : null; if (i) b.appendChild(i); b.appendChild(document.createTextNode(label)); b.addEventListener('click', fn); return b; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function say(text) {
    if (typeof S.say === 'function') { S.say(text); return; }
    var p = document.querySelector('.sn-lc-say');
    if (!p) { p = el('p', 'sn-lc-say sn-sr'); p.setAttribute('aria-live', 'polite'); document.body.appendChild(p); }
    p.textContent = ''; setTimeout(function () { p.textContent = text; }, 30);
  }
  function store(key, val) {
    try { if (val === undefined) { var s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return val === undefined ? null : false; }
  }
  if (window.PerformanceObserver) {
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (!e.hadRecentInput) stats.cls += e.value; }); }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {  }
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.duration > stats.worstEvent) stats.worstEvent = e.duration; }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch (e) {  }
  }
  var PAGE = (location.pathname.split('/').filter(function (x) { return x; }).pop() || 'home').replace(/\.html?$/i, '');
  var opts = { page: PAGE, fmt: null, mount: null, sheet: null, layout: null, notice: null, onClose: null };
  function debounce(fn, ms) { var t = 0; return function () { var a = arguments, me = this; clearTimeout(t); t = setTimeout(function () { fn.apply(me, a); }, ms == null ? BUDGET.TYPING : ms); }; }
  function stale(slot, onOff) {
    if (!slot) return; slot.classList.toggle('sn-stale', !!onOff);
    var m = slot.querySelector(':scope > .sn-stale__mark');
    if (onOff) { slot.setAttribute('aria-busy', 'true'); if (!m) { m = el('span', 'sn-stale__mark', 'Stale'); slot.insertBefore(m, slot.firstChild); } }
    else { slot.removeAttribute('aria-busy'); if (m) m.remove(); }
  }

  function bar(spec) {
    var b = el('span', 'sn-skel sn-skeleton__bar'), m = /w([123])/.exec(spec || '');
    if (m) b.setAttribute('data-w', m[1]); if (/\bend\b/.test(spec || '')) b.setAttribute('data-end', ''); if (/\blg\b/.test(spec || '')) b.setAttribute('data-lg', '');
    return b;
  }
  function cell(spec) {
    if (!/\btwo\b/.test(spec || '')) return bar(spec);
    var w = el('span', 'sn-skeleton__lines'); w.appendChild(bar(spec)); w.appendChild(bar('w1')); return w;
  }
  function skeleton(slot, o) {
    o = o || {};
    var isBody = slot.tagName === 'TBODY', shape = o.shape || (isBody ? 'rows' : 'lines'), mem = store('sn-skel:' + opts.page) || {}, was = (o.remember && mem[o.remember]) || {};
    if (typeof was === 'number') was = { n: was };
    var n = Math.max(1, Math.min(BUDGET.MAX_SK, was.n || o.n || (shape === 'chart' ? 1 : 4)));
    var h = o.height || was.h || 0, made = [], sentence = o.say || 'Loading', slowT = 0;
    function add(e) { made.push(e); slot.appendChild(e); return e; }
    slot.classList.add('sn-skeleton'); slot.setAttribute('aria-busy', 'true');
    if (h) slot.style.setProperty('--sn-skeleton-h', Math.round(h) + 'px');
    var sayP = el('p', 'sn-skeleton__say', sentence); sayP.setAttribute('role', 'status');
    if (o.slow) slot.setAttribute('data-slow', ''); else slowT = setTimeout(function () { slot.setAttribute('data-slow', ''); }, BUDGET.MARK_AFTER);
    if (shape === 'rows' && isBody) {
      var cols = o.cols || ['w3', 'w2', 'w1 end'], r0 = el('tr', 'sn-skeleton__sayrow'), c0 = el('td'); c0.colSpan = cols.length; c0.appendChild(sayP); r0.appendChild(c0); add(r0);
      for (var i = 1; i < n; i++) { var tr = el('tr', 'sn-skeleton__row sn-data-table__skel');    tr.setAttribute('aria-hidden', 'true'); cols.forEach(function (c) { var td = el('td'); if (/\bend\b/.test(c)) td.className = 'num'; td.appendChild(cell(c)); tr.appendChild(td); }); add(tr); }
    } else {
      add(sayP);
      for (var k = 0; k < n; k++) {
        if (shape === 'tiles') {
          var t = el('div', 'sn-figure-tile sn-figure-tile--skeleton'), lab = o.labels && o.labels[k];
          if (slot.getAttribute('role') === 'list') t.setAttribute('role', 'listitem');
          var fig = el('span', 'sn-skel'); fig.setAttribute('aria-hidden', 'true'); t.appendChild(fig);
          if (lab) t.appendChild(el('span', 'sn-figure-tile__label', lab)); else t.appendChild(bar('w2'));
          var dl = bar('w3'); dl.setAttribute('aria-hidden', 'true'); t.appendChild(dl); add(t);
        }
        else if (shape === 'cards') { var c = el('div', 'sn-skeleton__card'); c.setAttribute('aria-hidden', 'true'); c.appendChild(bar('w1')); c.appendChild(bar('lg w2')); c.appendChild(bar('w3')); add(c); }
        else if (shape === 'chart') { var ch = el('div', 'sn-skeleton__chart'); ch.setAttribute('aria-hidden', 'true'); add(ch); }
        else { var ln = bar(['w3', '', 'w2', 'w3'][k % 4]); ln.setAttribute('aria-hidden', 'true'); add(ln); }
      }
      if (shape === 'lines') slot.classList.add('sn-skeleton--lines'); else if (shape === 'tiles' || shape === 'cards') slot.classList.add('sn-skeleton--grid');
    }
    function clear() { clearTimeout(slowT); made.forEach(function (e) { e.remove(); }); made = []; slot.classList.remove('sn-skeleton', 'sn-skeleton--lines', 'sn-skeleton--grid'); slot.removeAttribute('aria-busy'); slot.removeAttribute('data-slow'); slot.style.removeProperty('--sn-skeleton-h'); }
    return {
      el: slot, say: function (t) { sayP.textContent = t; },
      fill: function (content, count) {
        clear();
        if (typeof content === 'function') content(slot); else if (typeof content === 'string') slot.insertAdjacentHTML('beforeend', content); else if (content) slot.appendChild(content);
        if (o.remember) {
          var first = shape === 'chart' || shape === 'lines' ? slot : slot.firstElementChild, keepIt = {};
          if (typeof count === 'number') keepIt.n = count; else if (was.n) keepIt.n = was.n;
          if (first && shape !== 'rows' && shape !== 'lines') keepIt.h = Math.round(first.getBoundingClientRect().height);
          mem = store('sn-skel:' + opts.page) || {}; mem[o.remember] = keepIt; store('sn-skel:' + opts.page, mem);
        }
        if (o.ready) say(o.ready);
        focusKick();
      },
      fail: function (text, retry) {
        var cs = getComputedStyle(slot), hh = slot.getBoundingClientRect().height - (isBody ? 0 : (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)); clear();
        var f = el('div', 'sn-skeleton__failed'), m = el('p', 'sn-inline-message sn-inline-message--boxed'); f.style.minHeight = Math.round(hh) + 'px';
        m.setAttribute('data-status', 'warn'); m.setAttribute('role', 'alert'); m.appendChild(el('span', null, (text || 'This could not be loaded') + ' '));
        if (retry) m.appendChild(btn('Try again', 'refresh-cw', function () { (f.closest('tr') || f).remove(); retry(); }, 'sn-btn sn-btn--sm sn-inline-message__action'));
        f.appendChild(m);
        if (isBody) { var tr = el('tr', 'sn-skeleton__sayrow'), td = el('td'); td.colSpan = (o.cols || [1, 2, 3]).length; td.appendChild(f); tr.appendChild(td); slot.appendChild(tr); } else slot.appendChild(f);
      }
    };
  }

  var lazies = [], io = null, idleArmed = false;
  function runLazy(L, why) {
    if (L.p) return L.p;
    if (io) io.unobserve(L.slot);
    stats.lazy += 1; if (why === 'seen') stats.lazySeen += 1; else if (why === 'idle') stats.lazyIdle += 1;
    L.p = Promise.resolve().then(function () { return L.build(L.slot); }).then(function (v) { L.sk.fill(typeof v === 'function' || typeof v === 'string' || (v && v.nodeType) ? v : null); L.done = true; },
      function (err) { L.sk.fail((L.o.failed || 'This section could not be drawn.'), function () { L.p = null; L.sk = skeleton(L.slot, L.o); runLazy(L, 'retry'); }); emit('fail', { area: 'lazy', name: L.o.say, error: err }); });
    return L.p;
  }
  function idle() {
    var next = lazies.filter(function (L) { return !L.p; })[0]; if (!next) { idleArmed = false; return; }
    var go = function () { runLazy(next, 'idle').then(function () { setTimeout(idle, 0); }); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 200);
  }
  function lazy(slot, build, o) {
    o = o || {};
    var L = { slot: slot, build: build, o: o, sk: skeleton(slot, o), p: null, done: false }; lazies.push(L);
    if (!io && window.IntersectionObserver) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var m = lazies.filter(function (x) { return x.slot === e.target; })[0]; if (m) runLazy(m, 'seen'); } }); }, { rootMargin: (o.margin || '100%') + ' 0px' });
    if (io) io.observe(slot); else runLazy(L, 'now');
    if (!idleArmed) { idleArmed = true; var arm = function () { setTimeout(idle, 300); }; if (document.readyState === 'complete') arm(); else window.addEventListener('load', arm, { once: true }); }
    return { build: function () { return runLazy(L, 'asked'); } };
  }
  function buildAll() { return Promise.all(lazies.map(function (L) { return runLazy(L, 'all'); })); }
  window.addEventListener('beforeprint', function () { buildAll(); });

  var kinds = {}, rows = [], latest = {}, seq = 0, unkept = false, sheet = null, sheetMade = false, countBtn = null, timer = 0;
  var WORD = { sending: ['Sending', 'info'], waiting: ['Waiting', 'idle'], notsaved: ['Not saved', 'warn'], refused: ['Not applied', 'bad'], superseded: ['Superseded', 'warn'], written: ['Saved', 'ok'] };
  var NEEDS = { notsaved: 1, refused: 1, superseded: 1 };
  var UNKEPT = 'These changes could not be kept on this device. Keep this page open until they are saved.';
  function kind(name, h) { kinds[name] = h; }
  function key() { return 'sn-outbox:' + opts.page; }
  function keep() {
    var ok = store(key(), rows.filter(function (r) { return r.state !== 'written' && r.state !== 'discarded'; }).map(function (r) { var c = {}; for (var k in r) if (k.charAt(0) !== '_') c[k] = r[k]; if (c.state === 'sending') c.state = 'waiting'; return c; }));
    if (ok === false && !unkept) { unkept = true; stats.unkept += 1; say(UNKEPT); window.addEventListener('beforeunload', guard); emit('fail', { area: 'storage', name: 'outbox', why: 'unkept' }); }
    if (ok !== false && unkept) { unkept = false; window.removeEventListener('beforeunload', guard); }
    paint(); emit('change', count());
  }
  function guard(e) { if (rows.some(function (r) { return r.state !== 'written'; })) { e.preventDefault(); e.returnValue = ''; } }
  function count() { var c = { waiting: 0, needs: 0, total: 0 }; rows.forEach(function (r) { if (r.state === 'written' || r.state === 'discarded') return; c.total += 1; if (NEEDS[r.state]) c.needs += 1; else c.waiting += 1; }); return c; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(t) { if (opts.fmt) return opts.fmt(new Date(t)); if (S.format && S.format.dateTime) return S.format.dateTime(new Date(t)); var d = new Date(t);
    return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function hhmm(t) { if (S.format && S.format.time) return S.format.time(new Date(t)); var d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function txt(r, which) { var v = r[which + 'Text']; return v != null ? String(v) : String(r[which]); }
  function show(r, value) { var h = kinds[r.kind]; if (h && h.show) try { h.show(r, value); } catch (e) { emit('fail', { area: 'show', name: r.what, error: e }); } }
  function target(r) { var h = kinds[r.kind]; try { return (h && h.find && h.find(r)) || null; } catch (e) { return null; } }

  function mark(r, state, words, withButtons) {
    var t = target(r); if (!t) return;
    var inCell = t.closest && t.closest('td'), host = inCell || t.parentNode, m = host.querySelector(':scope > .sn-save-mark');
    t.removeAttribute('data-save');
    if (!state) { if (m) m.remove(); t.removeAttribute('title'); return; }
    if (!m) { m = el('span', 'sn-save-mark'); if (inCell) host.appendChild(m); else t.insertAdjacentElement('afterend', m); }
    m.setAttribute('data-state', state); m.setAttribute('role', state === 'back' ? 'alert' : 'status'); m.textContent = '';
    var ic = state === 'saved' ? icon('check') : state === 'back' ? icon('triangle-alert') : state === 'waiting' ? icon('clock') : null; if (ic) m.appendChild(ic);
    m.appendChild(el('span', 'sn-save-mark__words', words)); t.title = words;
    if (state === 'saving' || state === 'waiting') t.setAttribute('data-save', 'pending');
    if (state === 'back') { t.setAttribute('data-save', 'back'); if (withButtons) { var a = el('span', 'sn-save-mark__acts'); a.appendChild(btn('Try again', 'refresh-cw', function () { retry(r.id); })); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); m.appendChild(a); } }
  }
  function isLatest(r) { return latest[r.kind + '|' + r.key] === r.id; }

  var chain = Promise.resolve();
  function oneTry(r, n) {
    var h = kinds[r.kind], T = lim().TRIES; if (!h || !h.send) return Promise.reject({ refused: true, reason: 'this page cannot send this kind of change' });
    r.tries = n; if (n > 1 && r._marked) mark(r, 'saving', 'Saving · try ' + n + ' of ' + T);
    return Promise.resolve().then(function () { return h.send(r, { attempt: n, id: r.job || r.id }); }).then(null, function (x) { throw x || {}; });
  }
  function attempt(r, n) {
    var L = lim();
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej({ unanswered: true }); }, L.TRY_TIMEOUT);
      oneTry(r, n).then(function (v) { clearTimeout(t); res(v); }, function (x) { clearTimeout(t); rej(x); });
    }).then(null, function (err) {
      if (err.refused || err.offline || away() || n >= L.TRIES) throw err;
      var d = Math.min(L.BACKOFF_CAP, L.BACKOFF * Math.pow(2, n - 1)); return wait(d / 2 + Math.random() * d / 2).then(function () { return attempt(r, n + 1); });
    });
  }
  function away() { try { return navigator.onLine === false; } catch (e) { return false; } }
  function waitingWords(r) { return 'Waiting to be sent · since ' + hhmm(r.at); }
  function backWords(r, refused) { return refused ? 'Not applied' + (r.why ? ': ' + r.why : '') + '. Put back to ' + txt(r, 'from') : 'Not saved: put back to ' + txt(r, 'from') + '. You entered ' + txt(r, 'to'); }
  function send(r) {
    r.state = 'sending'; r.why = ''; keep();
    clearTimeout(r._t); r._marked = false;
    r._t = setTimeout(function () { if (r.state === 'sending' && isLatest(r) && !r.quiet) { r._marked = true; mark(r, 'saving', r.tries > 1 ? 'Saving · try ' + r.tries + ' of ' + lim().TRIES : 'Saving'); } }, BUDGET.MARK_AFTER);
    var p, q = Q();
    if (q && typeof q.save === 'function') { var job = q.save({ key: r.kind + '|' + r.key, uid: r.job || r.id, label: r.what, quiet: true, run: function (ctx) { return oneTry(r, (ctx && ctx.attempt) || 1); } }); p = job && job.done ? job.done : Promise.resolve(job); }
    else { var own = function () { return attempt(r, 1); }; p = chain.then(own, own); chain = p.then(null, function () {  }); }
    return p.then(function () {
      clearTimeout(r._t); r.state = 'written'; stats.written += 1;
      if (isLatest(r)) { if ((r._marked || r._was) && !r.quiet) { mark(r, 'saved', 'Saved'); setTimeout(function () { if (isLatest(r) && r.state === 'written') mark(r, null); }, BUDGET.SAVED_MS); } else mark(r, null); }
      keep(); emit('written', r); if (!r.quiet) { say(r.what + ' saved'); if (r._was) keptSaved(r); }
      setTimeout(function () { rows = rows.filter(function (x) { return x !== r; }); paint(); }, sheet ? BUDGET.SAVED_MS : 0);
    }, function (err) {
      clearTimeout(r._t); err = err || {};
      if (err.offline || away() || (r.keep && !err.refused)) {
        r.state = 'waiting'; r._was = true; r.away = away() ? 'offline' : 'unreachable'; stats.kept += 1; if (isLatest(r) && !r.quiet) mark(r, 'waiting', waitingWords(r)); keep(); arm(); return;
      }
      if (!isLatest(r)) rows.forEach(function (x) { if (x !== r && x.kind === r.kind && x.key === r.key && x.at >= r.at && x.from === r.to) { x.from = r.from; x.fromText = r.fromText; } });
      r.state = err.refused ? (err.superseded ? 'superseded' : 'refused') : 'notsaved'; r.why = err.reason || '';
      if (err.refused) stats.refused += 1; stats.putBack += 1;
      if (isLatest(r)) { show(r, r.from); mark(r, 'back', backWords(r, err.refused), true); }
      keep(); emit('fail', { area: 'edit', name: r.what, why: r.state, error: err });
      say(r.what + ' ' + (err.refused ? 'not applied' : 'not saved') + ': put back to ' + txt(r, 'from') + '. Your change is kept under Changes waiting.');
    });
  }

  var keptDone = [], keptT = 0;
  function keptSaved(r) {
    keptDone.push(r); clearTimeout(keptT);
    keptT = setTimeout(function () {
      var done = keptDone, n = done.length; keptDone = []; if (!n) return;
      var why = done.every(function (x) { return x.away === 'offline'; }) ? 'kept while offline' : 'kept while SongNodes could not be reached';
      var text = n === 1 ? done[0].what + ' saved, ' + why : n + ' changes saved that were ' + why, q = Q();
      if (q && typeof q.toast === 'function') q.toast(text); else if (typeof S.toast === 'function') S.toast({ text: text }); else say(text);
    }, BUDGET.KEPT_GROUP);
  }
  function arm() { clearTimeout(timer); if (rows.some(function (r) { return r.state === 'waiting'; })) timer = setTimeout(flush, BUDGET.RESEND); }
  function flush() { clearTimeout(timer); rows.filter(function (r) { return r.state === 'waiting'; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (r) { send(r); }); }
  function edit(o) {
    if (o.from === o.to) return null;
    if (S.live && S.live.noteOwn) S.live.noteOwn(o.key);
    var r = { id: Date.now().toString(36) + '-' + (++seq), kind: o.kind, key: String(o.key), what: o.what || 'The change', from: o.from, to: o.to, fromText: o.fromText, toText: o.toText, at: Date.now(), payload: o.payload, job: null, keep: !!o.keep, quiet: !!o.quiet, state: 'sending', tries: 0, why: '' };
    rows.filter(function (x) { return x.kind === r.kind && x.key === r.key && x.state === 'waiting'; }).forEach(function (x) {
      r.from = x.from; r.fromText = x.fromText; clearTimeout(x._t); rows = rows.filter(function (y) { return y !== x; }); });
    r.job = r.id; latest[r.kind + '|' + r.key] = r.id; rows.push(r); stats.edits += 1;
    show(r, r.to); mark(r, null);
    send(r); return r;
  }
  function find(id) { return rows.filter(function (r) { return r.id === id; })[0]; }
  function retry(id) { var r = find(id); if (!r || r.state === 'sending' || r.state === 'written') return; if (isLatest(r)) { show(r, r.to); mark(r, null); } send(r); }
  function discard(id) {
    var r = find(id); if (!r || r.state === 'sending' || r.state === 'discarded') return;
    if (!sheet) open();
    var was = r.state; r.state = 'discarded'; if (isLatest(r)) { show(r, r.from); mark(r, null); }
    r._undo = function () { clearTimeout(r._d); r.state = was; if (isLatest(r) && was === 'waiting') { show(r, r.to); mark(r, 'waiting', waitingWords(r)); } keep(); };
    r._d = setTimeout(function () { rows = rows.filter(function (x) { return x !== r; }); keep(); }, BUDGET.UNDO_MS);
    paint(); emit('change', count());
  }

  function countWords(c) { var w = function (n, s) { return n + ' change' + (n === 1 ? '' : 's') + ' ' + s; };
    return c.needs && c.waiting ? c.waiting + ' waiting, ' + c.needs + ' not saved' : c.needs ? w(c.needs, 'not saved') : w(c.waiting, 'waiting'); }
  function notice() {
    var host = opts.notice, m = host && host.querySelector('.sn-outbox__unkept');
    if (!host) return;
    if (!unkept) { if (m) m.remove(); return; }
    if (!m) { m = el('p', 'sn-inline-message sn-inline-message--boxed sn-outbox__unkept', UNKEPT); m.setAttribute('data-status', 'warn'); m.setAttribute('role', 'alert'); host.appendChild(m); }
  }
  function paint() {
    var c = count(), host = opts.mount || null;
    if (host) {
      if (!c.total) { if (countBtn) { countBtn.remove(); countBtn = null; } }
      else { if (!countBtn || !countBtn.isConnected) { countBtn = el('button', 'sn-btn sn-btn--sm sn-btn--quiet sn-outbox__count'); countBtn.type = 'button'; countBtn.setAttribute('aria-haspopup', 'dialog'); countBtn.addEventListener('click', open); host.appendChild(countBtn); }
        var attn = c.needs > 0 || unkept, i = icon(attn ? 'triangle-alert' : 'upload');
        countBtn.textContent = ''; if (i) countBtn.appendChild(i); countBtn.appendChild(document.createTextNode(countWords(c) + (unkept ? ', not kept on this device' : '')));
        if (attn) countBtn.setAttribute('data-attn', ''); else countBtn.removeAttribute('data-attn'); }
    }
    notice();
    if (sheet) drawList();
  }
  function drawList() {
    var body = sheet.querySelector('.sn-side-sheet__body'); if (!body) return; body.textContent = '';
    var vis = rows.slice().sort(function (a, b) { return (NEEDS[b.state] ? 1 : 0) - (NEEDS[a.state] ? 1 : 0) || a.at - b.at; });
    if (unkept) { var u = el('p', 'sn-inline-message sn-inline-message--boxed', UNKEPT); u.setAttribute('data-status', 'warn'); u.setAttribute('role', 'alert'); body.appendChild(u); }
    if (!vis.length) { var e = el('p', 'sn-outbox__empty'), ei = icon('check'); if (ei) e.appendChild(ei); e.appendChild(el('span', null, 'Every change from this device is saved.')); body.appendChild(e); return; }
    body.appendChild(el('p', 'sn-outbox__lede', 'Changes made on this device that SongNodes has not saved yet. They stay here until they are saved or you discard them.'));
    var ul = el('ul', 'sn-outbox__list');
    vis.forEach(function (r) {
      var li = el('li', 'sn-outbox__row' + (r.state === 'discarded' ? ' sn-lc-gone' : '')), w = WORD[r.state] || ['Discarded', 'idle'], pill = el('span', 'sn-pill sn-status-pill', w[0]); li.setAttribute('data-state', r.state);
      pill.setAttribute('data-status', w[1]); li.appendChild(pill); li.appendChild(el('span', 'sn-outbox__what', r.what));
      li.appendChild(el('span', 'sn-outbox__val', txt(r, 'from') + ' to ' + txt(r, 'to')));
      if (r.why) li.appendChild(el('span', 'sn-outbox__why', r.why));
      li.appendChild(el('span', 'sn-outbox__when', fmt(r.at)));
      var a = el('div', 'sn-outbox__acts');
      if (r.state === 'discarded') a.appendChild(btn('Undo', 'undo-2', function () { if (r._undo) r._undo(); }));
      else if (NEEDS[r.state]) { a.appendChild(btn(r.state === 'superseded' ? 'Reapply' : 'Try again', 'refresh-cw', function () { retry(r.id); })); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); }
      else if (r.state === 'waiting') { a.appendChild(btn('Send now', 'upload', flush)); a.appendChild(btn('Discard', null, function () { discard(r.id); }, 'sn-btn sn-btn--sm sn-btn--quiet')); }
      if (a.children.length) li.appendChild(a); ul.appendChild(li);
    });
    body.appendChild(ul);
  }
  var PHONE = window.matchMedia ? window.matchMedia('(max-width: 767.98px)') : { matches: false };
  function scrim() { var l = sheet && sheet.parentNode; return l && l.querySelector ? l.querySelector(':scope > .sn-side-sheet__scrim') : null; }
  function onKey(e) {
    if (!sheet) return;
    if (e.key === 'Escape' && (PHONE.matches || sheet.contains(document.activeElement))) { e.stopPropagation(); close(); return; }
    if (e.key === 'Tab' && PHONE.matches) {
      var f = sheet.querySelectorAll('button, [href], [tabindex="-1"]'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  function onScrim() { close(); }
  function open() {
    if (sheet) return;
    sheetMade = !opts.sheet;
    if (sheetMade) { sheet = el('aside', 'sn-side-sheet sn-side-sheet--overlay'); (opts.layout || document.querySelector('.sn-side-sheet__layout') || document.body).appendChild(sheet); }
    else { sheet = opts.sheet; sheet.textContent = ''; sheet.hidden = false; }
    sheet.classList.add('sn-outbox'); sheet.setAttribute('aria-labelledby', 'sn-outbox-title');
    var hd = el('span', 'sn-side-sheet__handle'); hd.setAttribute('aria-hidden', 'true'); sheet.appendChild(hd);
    var h = el('div', 'sn-side-sheet__head'), t = el('h2', 'sn-title title-s sn-side-sheet__title', 'Changes waiting'); t.id = 'sn-outbox-title'; t.tabIndex = -1; h.appendChild(t);
    var x = btn('', 'x', close, 'sn-btn sn-btn--icon sn-btn--quiet'); x.setAttribute('aria-label', 'Close changes waiting'); h.appendChild(x);
    sheet.appendChild(h); sheet.appendChild(el('div', 'sn-side-sheet__body'));
    if (PHONE.matches) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); var sc = scrim(); if (sc) { sc.hidden = false; sc.addEventListener('click', onScrim); } }
    document.addEventListener('keydown', onKey, true);
    drawList(); t.focus();
  }
  function close() {
    if (!sheet) return;
    var sc = scrim(); if (sc) { sc.hidden = true; sc.removeEventListener('click', onScrim); }
    sheet.classList.remove('sn-outbox'); sheet.removeAttribute('role'); sheet.removeAttribute('aria-modal');
    if (sheetMade) sheet.remove(); else { sheet.textContent = ''; sheet.hidden = true; }
    sheet = null; document.removeEventListener('keydown', onKey, true);
    rows = rows.filter(function (r) { return r.state !== 'written' && r.state !== 'discarded'; }); keep();
    if (typeof opts.onClose === 'function') try { opts.onClose(); } catch (e) { emit('fail', { area: 'outbox', name: 'onClose', error: e }); }
    if (countBtn) countBtn.focus();
  }
  function init(o) {
    o = o || {}; for (var k in o) opts[k] = o[k];
    var kept = store(key()) || []; rows = kept.filter(function (r) { return r && r.id && r.kind; }).concat(rows.filter(function (r) { return !kept.some(function (k2) { return k2.id === r.id; }); }));
    rows.forEach(function (r) { latest[r.kind + '|' + r.key] = r.id; });
    paint(); return count();
  }
  function resume() {
    var c = count(); if (!c.total) return c;
    rows.forEach(function (r) { if (!isLatest(r)) return; if (r.state === 'waiting') { show(r, r.to); if (!r.quiet) mark(r, 'waiting', waitingWords(r)); r._was = true; } else if (NEEDS[r.state]) mark(r, 'back', backWords(r, r.state !== 'notsaved'), true); });
    var words = 'Kept from earlier: ' + countWords(c), q = Q();
    if (!c.needs && q && typeof q.toast === 'function') q.toast(words); else say(words);
    flush(); return c;
  }

  var fstat = { restores: 0, moved: 0, worst: 0, fallback: 0, recorded: 0 }, focusKick = function () {};
  var FCI_SKIP = 'dialog, [role="dialog"], [aria-modal="true"], .sn-side-sheet, .sn-nav-drawer, [role="menu"], [popover]';
  var FCI_KEYS = { PageUp: 1, PageDown: 1, Home: 1, End: 1, ArrowUp: 1, ArrowDown: 1, ' ': 1, Spacebar: 1, Tab: 1 };
  var INTENT_MS = 1200, SETTLE_MS = 160, KEEP_VIEWS = 20;
  function motionOff() {
    if (S.live && typeof S.live.reduced === 'function') return S.live.reduced();
    var m = document.documentElement.getAttribute('data-motion'); if (m === 'full') return false;
    return m === 'reduce' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function focusItem(o) {
    o = o || {};
    var de = document.documentElement, itemsSel = o.items || '[data-focus-item]', stuckSel = o.stuck || '[data-focus-stuck], .sn-app-header';
    var watch = o.root || document.body, view = String(o.view == null ? '' : o.view), KEY = 'sn-focus:' + (o.page || opts.page);
    function readMem() {
      var q = Q(), v;
      if (q && typeof q.settingValue === 'function') { try { v = JSON.parse(q.settingValue(KEY) || 'null'); } catch (e) { v = null; } } else v = store(KEY);
      return v && typeof v === 'object' ? v : {};
    }
    function writeMem(m) { var q = Q(); if (q && typeof q.setting === 'function') q.setting(KEY, JSON.stringify(m)); else store(KEY, m); }
    var mem = readMem();
    var target = null, intentAt = -1e9, settleT = 0, ready = false, ours = null, stuckH = 0, gap = 0, alive = true, ro = null, mo = null, prevRestore = null;
    function timed(fn) { return function () { if (!alive) return; var t0 = performance.now(); try { return fn.apply(this, arguments); } finally { var d = performance.now() - t0; if (d > fstat.worst) fstat.worst = d; } }; }
    function usable(e) { return !e.closest(FCI_SKIP) && e.getClientRects().length > 0; }
    function list() { return Array.prototype.filter.call(document.querySelectorAll(itemsSel), usable); }
    function idOf(e) { return e.getAttribute('data-focus-item') || ''; }
    function byId(id) { var all = document.querySelectorAll(itemsSel); for (var i = 0; i < all.length; i++) if (idOf(all[i]) === id && usable(all[i])) return all[i]; return null; }
    function stuckEls() { return typeof stuckSel === 'string' ? document.querySelectorAll(stuckSel) : (stuckSel && stuckSel.length != null ? stuckSel : stuckSel ? [stuckSel] : []); }
    function measure() {
      var h = 0;
      Array.prototype.forEach.call(stuckEls(), function (e) {
        var cs = getComputedStyle(e);
        if (cs.position === 'sticky') h = Math.max(h, (parseFloat(cs.top) || 0) + e.offsetHeight);
        else if (cs.position === 'fixed') { var r = e.getBoundingClientRect(); if (r.top <= 1) h = Math.max(h, r.bottom); }
      });
      stuckH = Math.round(h); de.style.setProperty('--sn-fci-stuck', stuckH + 'px');
      gap = parseFloat(getComputedStyle(de).getPropertyValue('--space-2')) || 0;
      var wide = PHONE.matches && list().some(function (e) { return e.getBoundingClientRect().width > window.innerWidth + 1; });
      de.classList.toggle('sn-fci-wide', wide);
      snapNow();
    }

    function snapNow() {
      if (o.snap === false) return;
      var all = list(), on = false;
      if (all.length && !motionOff()) { var pos = all[0].getBoundingClientRect().top + window.scrollY - (stuckH + gap), max = de.scrollHeight - window.innerHeight; on = max > 0 && max >= pos; }
      if (de.classList.contains('sn-fci-snap') !== on) de.classList.toggle('sn-fci-snap', on);
    }
    function line() { return stuckH + gap; }
    function here() {
      if (window.scrollY <= 0) return null;
      var L = line(), all = list(), i, r;
      for (i = 0; i < all.length; i++) { r = all[i].getBoundingClientRect(); if (r.bottom > L + 1) break; }
      if (!all.length) return null; if (i >= all.length) i = all.length - 1;
      r = all[i].getBoundingClientRect(); if (i === 0 && r.top > L + 1) return null;
      return { id: idOf(all[i]), off: Math.round((L - r.top) * 10) / 10, next: all.slice(i + 1, i + 6).map(idOf) };
    }
    function remember(rec) {
      mem = readMem();
      if (rec) { mem[view] = { id: rec.id, off: rec.off, next: rec.next, at: Date.now() }; fstat.recorded += 1; } else delete mem[view];
      Object.keys(mem).sort(function (a, b) { return (mem[b].at || 0) - (mem[a].at || 0); }).slice(KEEP_VIEWS).forEach(function (k) { delete mem[k]; });
      writeMem(mem);
    }
    function fallback() {
      var n = (target.next || []).filter(function (id) { return byId(id); })[0];
      fstat.fallback += 1; target = n ? { id: n, off: 0, next: [] } : null;
    }
    function place() {
      if (!target) return;
      var it = byId(target.id); if (!it) { if (ready) { fallback(); if (target) place(); else if (window.scrollY > 0) { ours = 0; window.scrollTo({ top: 0, left: window.scrollX, behavior: 'instant' }); } } return; }
      var want = line() - target.off, d = it.getBoundingClientRect().top - want; if (Math.abs(d) <= 0.5) return;
      var max = Math.max(0, de.scrollHeight - window.innerHeight), y = Math.max(0, Math.min(max, Math.round(window.scrollY + d)));
      ours = y; window.scrollTo({ top: y, left: window.scrollX, behavior: 'instant' }); fstat.restores += 1;
      if (y < max && y > 0) { var err = Math.abs(it.getBoundingClientRect().top - want); if (err > fstat.moved) fstat.moved = err; }
    }
    var kick = timed(function () { snapNow(); if (Date.now() - intentAt > INTENT_MS) place(); });
    var settle = timed(function () { clearTimeout(settleT); settleT = 0; var rec = here(); target = rec; remember(rec); });
    var onScroll = timed(function () {
      if (ours != null && Math.abs(window.scrollY - ours) <= 1) { ours = null; return; }
      ours = null;
      if (Date.now() - intentAt <= INTENT_MS) { target = null; clearTimeout(settleT); settleT = setTimeout(settle, SETTLE_MS); }
      else place();
    });
    function intent() { intentAt = Date.now(); }
    function onKey(e) { var t = e.target; if (FCI_KEYS[e.key] && !(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && e.key !== 'Tab')) intent(); }
    function onPointer(e) { if (e.target === de || e.target === document.body) intent(); }
    var onResize = timed(function () { measure(); place(); });
    var onScrollEnd = function () { if (alive && settleT && Date.now() - intentAt <= INTENT_MS) settle(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) window.addEventListener('scrollend', onScrollEnd);
    ['wheel', 'touchstart', 'touchmove'].forEach(function (k) { window.addEventListener(k, intent, { passive: true }); });
    window.addEventListener('keydown', onKey, true); window.addEventListener('pointerdown', onPointer, true); window.addEventListener('hashchange', intent);
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) { ro = new ResizeObserver(timed(function () { measure(); kick(); })); ro.observe(watch); Array.prototype.forEach.call(stuckEls(), function (e) { ro.observe(e); }); }
    if (window.MutationObserver) { mo = new MutationObserver(kick); mo.observe(watch, { childList: true, subtree: true }); }
    try { if ('scrollRestoration' in history) { prevRestore = history.scrollRestoration; history.scrollRestoration = 'manual'; } } catch (e) {  }
    measure();
    target = mem[view] ? { id: mem[view].id, off: +mem[view].off || 0, next: mem[view].next || [] } : null;
    focusKick = kick; place();
    return {
      view: timed(function (k) {
        var now = here(); if (now) remember(now); view = String(k == null ? '' : k); setTimeout(snapNow, 0);
        mem = readMem(); var m = mem[view]; target = m ? { id: m.id, off: +m.off || 0, next: m.next || [] } : now; place();
      }),
      ready: timed(function () { ready = true; measure(); place(); }),
      current: function () { return target ? { id: target.id, off: target.off } : null; },
      restore: timed(function () { measure(); place(); }),
      stop: function () {
        alive = false; window.removeEventListener('scroll', onScroll); window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onPointer, true);
        window.removeEventListener('hashchange', intent); window.removeEventListener('resize', onResize); window.removeEventListener('scrollend', onScrollEnd); clearTimeout(settleT); settleT = 0;
        ['wheel', 'touchstart', 'touchmove'].forEach(function (k) { window.removeEventListener(k, intent); });
        if (ro) ro.disconnect(); if (mo) mo.disconnect(); de.classList.remove('sn-fci-snap', 'sn-fci-wide'); de.style.removeProperty('--sn-fci-stuck'); focusKick = function () {};
        try { if (prevRestore) history.scrollRestoration = prevRestore; } catch (e) {  }
      }
    };
  }
  window.addEventListener('online', function () { if (rows.some(function (r) { return r.state === 'waiting'; })) flush(); });
  window.addEventListener('storage', function (e) { if (e.key === key() && !rows.some(function (r) { return r.state === 'sending'; })) init({}); });

  S.resp = { version: '1.1.0', source: 'LedgerSchedule LS_RESP', budget: BUDGET, skeleton: skeleton, lazy: lazy, buildAll: buildAll, stale: stale, debounce: debounce,
    kind: kind, edit: edit, on: on, focusItem: focusItem, focus: focusItem,
    stats: function () { var s = JSON.parse(JSON.stringify(stats)); s.cls = +s.cls.toFixed(3); s.worstEvent = Math.round(s.worstEvent);
      s.focus = { restores: fstat.restores, moved: +fstat.moved.toFixed(1), worst: Math.round(fstat.worst), fallback: fstat.fallback, recorded: fstat.recorded }; return s; },
    outbox: { init: init, resume: resume, flush: flush, list: function () { return rows.map(function (r) { var c = {}; for (var k in r) if (k.charAt(0) !== '_') c[k] = r[k]; return c; }); }, count: count, retry: retry, discard: discard, open: open, close: close } };
})();


(function () {
  var S = window.SongNodes; if (!S) return;
  var esc = S.esc, icon = S.icon;

  var GROUPS = ["set", "transition", "track", "service"];
  var FLAGS = {
    "duplicate": { group: "set", icon: "copy", tone: "warn", label: "Twice in this set", words: "Also in slot {other}.", src: { text: "Go to slot {other}", samePage: true } },
    "locked-off-target": { group: "set", icon: "lock", tone: "warn", label: "Locked off target", words: "Locked at energy {energy}; the shape asks for {target} here. A rebuild fills around it.", src: { text: "Unlock slot {slot}", samePage: true } },
    "key-clash": { group: "transition", icon: "piano", tone: "bad", label: "Key clash", words: "{from} to {to} after slot {prev}: these keys clash.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "bpm-jump": { group: "transition", icon: "timer", tone: "bad", label: "BPM jump", words: "{from} to {to} BPM after slot {prev}: a gap of {gap}, more than 8.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "energy-jump": { group: "transition", icon: "gauge", tone: "bad", label: "Energy jump", words: "{step} after slot {prev}.", src: { text: "Change slot {slot} in the set builder", module: "sets" } },
    "no-key": { group: "track", icon: "piano", tone: "warn", label: "No key", words: "No key yet, so transitions into and out of this track show “key ?”.", src: { text: "Add the key in Key & mood", module: "harmony" } },
    "no-bpm": { group: "track", icon: "timer", tone: "warn", label: "No BPM", words: "No BPM yet, so transitions into and out of this track show “BPM ?”.", src: { text: "Add the BPM in track detail", module: "library" } },
    "check-energy": { group: "track", icon: "flag", tone: "warn", label: "Check energy", words: "Energy {energy} is an estimate from BPM and source.", src: { text: "Set the energy in Key & mood", module: "harmony" } },
    "check-match": { group: "track", icon: "clipboard-check", tone: "info", label: "Check {service} match", words: "Matched to {service} by name only.", src: { text: "Review the match in Sources", module: "sources" } },
    "analysis-pending": { group: "track", icon: "audio-waveform", tone: "info", label: "Analysis pending", words: "Waiting for the weekly run on {date} to work out key, BPM and energy." },
    "not-on-service": { group: "service", icon: "plug", tone: "warn", label: "Not on {service}", words: "Not available on {service}, so the weekly run leaves it out of the playlist.", src: { text: "Match it by hand in track detail", module: "library" } }
  };
  function fill(t, d) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return d && d[k] != null ? String(d[k]) : m; }); }
  function warn(msg) { if (window.console) console.warn("SongNodes.cardFlag: " + msg); }

  function cardFlag(o) {
    var f = FLAGS[o.flag]; if (!f) { warn("no flag \"" + o.flag + "\" in the flag table."); return ""; }
    var d = o.data || {}, label = fill(f.label, d), id = esc(o.id);
    var lines = o.lines && o.lines.length ? o.lines : [fill(f.words, d)];
    var n = o.count != null ? o.count : (lines.length > 1 ? lines.length : 0);
    var keep = f.tone === "bad" || !!o.words;
    var body = lines.length > 1 ? "<ol>" + lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ol>" : '<span class="sn-cflag__line">' + esc(lines[0]) + "</span>";
    var src = "";
    if (f.src && o.href) src = '<span class="sn-cflag__src">' + S.sourceLink({ text: fill(f.src.text, d), href: o.href, module: f.src.module, samePage: !!f.src.samePage }) + "</span>";
    else if (f.tone !== "info") warn("\"" + o.flag + "\" is a warning and needs href for its source link.");
    return '<span class="sn-infotip sn-cflag' + (keep ? " sn-cflag--words" : "") + (o.ask ? " sn-cflag--ask" : "") + '" data-tone="' + f.tone + '" data-flag="' + esc(o.flag) + '">' +
      '<button type="button" class="sn-infotip__btn sn-cflag__btn' + (n ? " sn-cflag__btn--n" : "") + '" aria-label="' + esc(label + (n ? ", " + n : "")) + '" aria-expanded="false" aria-controls="' + id + '" aria-describedby="' + id + '">' +
      icon(f.icon) + (keep ? '<span class="sn-cflag__w">' + esc(label) + "</span>" : "") + (n ? '<span class="sn-cflag__n">' + esc(n) + "</span>" : "") + "</button>" +
      '<span class="sn-tooltip sn-infotip__tip sn-cflag__tip" id="' + id + '" role="tooltip" hidden><b class="sn-cflag__head">' + esc(label) + "</b>" + body + src + "</span></span>";
  }

  function cardFlags(list, opts) {
    var keys = Object.keys(FLAGS);
    var sorted = (list || []).slice().sort(function (a, b) {
      var fa = FLAGS[a.flag], fb = FLAGS[b.flag]; if (!fa || !fb) return 0;
      return (GROUPS.indexOf(fa.group) - GROUPS.indexOf(fb.group)) || (keys.indexOf(a.flag) - keys.indexOf(b.flag));
    });
    return '<span class="sn-cflags"' + (sorted.length && opts && opts.label ? ' role="group" aria-label="' + esc(opts.label) + '"' : "") + ">" + sorted.map(cardFlag).join("") + "</span>";
  }

  function phone() { return !!(window.matchMedia && window.matchMedia("(max-width: 767.98px)").matches); }
  function placeFixed(tip, btn, end) {
    tip.removeAttribute("data-fixed"); if (phone() || !btn) return;
    tip.style.setProperty("--sn-tip-x", "0px"); tip.style.setProperty("--sn-tip-y", "0px"); tip.setAttribute("data-fixed", "");
    var r = tip.getBoundingClientRect(), b = btn.getBoundingClientRect(), GAP = 4, EDGE = 8;
    var x = end ? b.right - r.width : b.left, y = b.bottom + GAP;
    if (x + r.width > window.innerWidth - EDGE) x = window.innerWidth - EDGE - r.width;
    if (x < EDGE) x = EDGE;
    if (y + r.height > window.innerHeight - EDGE && b.top - GAP - r.height >= EDGE) y = b.top - GAP - r.height;
    tip.style.setProperty("--sn-tip-x", (x - r.left) + "px"); tip.style.setProperty("--sn-tip-y", (y - r.top) + "px");
  }
  function placeFlag(tip) { placeFixed(tip, tip.parentNode.querySelector(":scope > .sn-cflag__btn"), false); }
  function placeAction(tip) { placeFixed(tip, tip.parentNode.querySelector(":scope > .sn-sugact__btn"), true); }
  function replaceOpen() {
    var t = document.querySelectorAll(".sn-cflag__tip:not([hidden]):not(.sn-infotip__tip--static), .sn-sugact__tip:not([hidden]):not(.sn-sugact__tip--static)");
    for (var i = 0; i < t.length; i++) { if (t[i].classList.contains("sn-cflag__tip")) placeFlag(t[i]); else placeAction(t[i]); }
  }
  if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {

    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t.classList && t.classList.contains("sn-cflag__tip") && !t.hidden && !t.classList.contains("sn-infotip__tip--static")) placeFlag(t); }
    }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
    window.addEventListener("scroll", replaceOpen, true); window.addEventListener("resize", replaceOpen);

    window.addEventListener("keydown", function (e) {
      var a = document.activeElement, t = e.key === "Escape" && a && a.closest ? a.closest(".sn-cflag__tip") : null;
      if (t) { var b = t.parentNode.querySelector(":scope > .sn-cflag__btn"); if (b) b.focus(); }
    }, true);
  }

  function rowAsk(control, o) {
    var host = control.closest(".sn-ract-zone") || control, row = control.closest(o.row || "tr, li, .sn-card");
    var ask = document.createElement("span"); ask.className = "sn-rask"; ask.setAttribute("role", "group"); ask.setAttribute("aria-label", o.question);
    ask.innerHTML = '<span class="sn-rask__q">' + esc(o.question) + '</span><button type="button" class="sn-btn sn-btn--sm" data-rask="no">Cancel</button><button type="button" class="sn-btn sn-btn--sm sn-btn--danger" data-rask="yes">' + esc(o.confirm) + "</button>";
    function first(el) { return el ? el.querySelector(".sn-ract-zone button:not([disabled]), .sn-ract-zone a[href], button:not([disabled]), a[href]") : null; }
    function close(refocus) { if (ask.parentNode) ask.parentNode.removeChild(ask); host.hidden = false; if (refocus) control.focus(); }
    ask.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(true); if (o.onCancel) o.onCancel(); } });
    ask.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rask]"); if (!b) return;
      if (b.getAttribute("data-rask") === "no") { close(true); if (o.onCancel) o.onCancel(); return; }
      var next = row ? (row.nextElementSibling || row.previousElementSibling) : null;
      close(false); if (o.onConfirm) o.onConfirm();
      if (row && document.contains(row)) { control.focus(); return; }
      var t = first(next && document.contains(next) ? next : null) || o.heading || null; if (t) t.focus();
    });
    host.hidden = true; host.parentNode.insertBefore(ask, host.nextSibling);
    ask.querySelector('[data-rask="no"]').focus();
    return ask;
  }

  function suggestionActions(list, opts) {
    var a = (list || []).slice(0, 4);
    if (list && list.length > 4) { if (window.console) console.warn("SongNodes.suggestionActions: at most four icon actions on a row; use RowActions for more."); }
    return '<div class="sn-sugact"' + (opts && opts.label ? ' role="group" aria-label="' + esc(opts.label) + '"' : "") + ">" + a.map(function (x) {
      var id = esc(x.id), st = x.state || "", glyph = x.go ? S.goIcon(x.go) : icon(st === "done" ? "circle-check" : x.icon);
      var attrs = ' class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-sugact__btn" aria-label="' + esc(x.label) + '" aria-describedby="' + id + '"' +
        (x.act ? ' data-act="' + esc(x.act) + '"' : "") + (st ? ' data-state="' + esc(st) + '"' : "") + (st === "unavailable" ? ' aria-disabled="true"' : "") +
        (typeof x.pressed === "boolean" ? ' aria-pressed="' + x.pressed + '"' : "");
      var ctl = x.go && x.href && st !== "unavailable" ? "<a" + attrs + ' href="' + esc(x.href) + '" target="_blank" rel="noopener">' + glyph + "</a>" : '<button type="button"' + attrs + ">" + glyph + "</button>";
      return '<span class="sn-sugact__item">' + ctl + '<span class="sn-tooltip sn-sugact__tip" id="' + id + '" role="tooltip" hidden>' + esc(x.tip) + "</span></span>";
    }).join("") + "</div>";
  }

  var tipsOn = false;
  function suggestionTips() {
    if (tipsOn || typeof document === "undefined") return; tipsOn = true;
    var open = null, timer = null, pressTimer = null, longPressed = false, touch = false, DELAY = 500;
    function tipOf(item) { return item.querySelector(":scope > .sn-sugact__tip"); }
    function hide() { clearTimeout(timer); if (open) { var t = tipOf(open); if (t) t.hidden = true; open = null; } }
    function show(item) {
      clearTimeout(timer); if (open === item) return; hide();
      var t = tipOf(item); if (!t) return; t.hidden = false; open = item; placeAction(t);
    }
    function itemOf(e) { return e.target && e.target.closest ? e.target.closest(".sn-sugact__item") : null; }
    document.addEventListener("mouseover", function (e) {
      if (touch) return; var it = itemOf(e); if (!it || open === it) return;
      clearTimeout(timer); timer = setTimeout(function () { show(it); }, DELAY);
    });
    document.addEventListener("mouseout", function (e) {
      if (touch) return; var it = itemOf(e); if (!it || it.contains(e.relatedTarget)) return;
      clearTimeout(timer); if (open === it) hide();
    });
    document.addEventListener("focusin", function (e) {
      var it = itemOf(e); if (!it) { if (open) hide(); return; }
      var kb = true; try { kb = e.target.matches(":focus-visible"); } catch (x) {}
      if (kb) show(it);
    });
    document.addEventListener("focusout", function (e) { var it = itemOf(e); if (it && open === it && !it.contains(e.relatedTarget)) hide(); });
    document.addEventListener("pointerdown", function (e) {
      touch = e.pointerType !== "mouse"; longPressed = false; var it = itemOf(e);
      if (open && open !== it) hide();
      if (touch && it) { clearTimeout(pressTimer); pressTimer = setTimeout(function () { longPressed = true; show(it); }, DELAY); }
    }, true);
    function endPress() { clearTimeout(pressTimer); }
    document.addEventListener("pointerup", endPress, true); document.addEventListener("pointercancel", endPress, true);
    document.addEventListener("contextmenu", function (e) { if (touch && itemOf(e)) e.preventDefault(); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".sn-sugact__btn") : null; if (!b) return;
      var st = b.getAttribute("data-state");
      if (longPressed) { longPressed = false; e.preventDefault(); e.stopPropagation(); return; }
      if (b.getAttribute("aria-disabled") === "true" || st === "done") { e.preventDefault(); e.stopPropagation(); show(b.parentNode); return; }
      hide();
    }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { e.stopPropagation(); hide(); } }, true);
  }

  S.CARD_FLAGS = FLAGS; S.CARD_FLAG_GROUPS = GROUPS;
  S.cardFlag = cardFlag; S.cardFlags = cardFlags; S.rowAsk = rowAsk;
  S.suggestionActions = suggestionActions; S.suggestionTips = suggestionTips;
})();

/* SongNodes 2.2.0 (19 Dec 2026), ported from Bean Alliance LS_TABLE 1.0.1, LS_FIT 1.0.0 and LS_ARRIVE 1.0.0;
   2.3.0 (19 Dec 2026, from Bean Alliance LS_TABLE 1.1.0): SongNodes.tableFit 1.1.0, whose row opener reads More in a TreeTable.
   SongNodes.tableFit (DataTable --fit), SongNodes.fit (popovers kept in their frame), SongNodes.arrive (ArrivalHighlight)
   and the in-step start of the CardFlag --ask fade. No styles of their own (bundle.css, 68-fit-arrive.css), no network, no storage. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tableFit || typeof document === 'undefined') return;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var words = function (e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); };
  var esc = S.esc || function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function icon(name) { try { return S.icon ? S.icon(name) : ''; } catch (e) { return ''; } }
  function reduced() {
    var m = document.documentElement.getAttribute('data-motion');
    if (m === 'reduce') return true; if (m === 'full') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function say(t) { if (S.say) S.say(t); }

  /* ---- SongNodes.tableFit: DataTable --fit (DATA-428 to DATA-435) ------------------------------------------------------
     table.sn-table.sn-table--fit is found by itself, also when the page draws it later.
       thead th[data-p]     1 (or none) never steps out; a higher number steps out sooner; on a tie the rightmost goes first
       a select, track, flags or actions cell, a column holding a control, and a column the person hid never step out
       table[data-detail="page"]  the page shows the stepped-out columns itself (a SideSheet); no row opener is added
     A --stack DataTable under 600px is drawn as cards by bundle.css and shows every field: nothing steps out there.
     A table with a cell across part of the columns, or down several rows, is never changed (skipped: true). */
  var T_SEL = 'table.sn-table.sn-table--fit', PHONE = '(max-width: 599px)', SLACK = 1;
  var KEEP_CELL = '.sn-data-table__sel, .sn-data-table__track, .sn-data-table__actions, .sn-cflags-cell';
  var KEEP_CTL = 'input:not([type=hidden]), select, textarea, button, [role="button"]';
  var tstate = new WeakMap(), due = new Set(), sized = new Set(), typed = new Set(), raf = 0, mo = null, ro = null;
  function width(e) { return e.getBoundingClientRect().width; }
  function head(t) { return t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : null; }
  function ours(tr) { return tr.classList.contains('sn-data-table__detail'); }
  function bodyRows(t) { var a = []; each(t.tBodies, function (b) { each(b.rows, function (r) { if (!ours(r)) a.push(r); }); }); return a; }
  function room(t) { var p = t.parentElement, s = getComputedStyle(p); return p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }
  function st(t) { var s = tstate.get(t); if (!s) { s = { out: [], all: false, box: null }; tstate.set(t, s); } return s; }
  function label(th, td) {
    if (td && td.getAttribute('data-label')) return td.getAttribute('data-label');
    if (th.getAttribute('data-label')) return th.getAttribute('data-label');
    var c = th.cloneNode(true); each(c.querySelectorAll('.sn-sr, .sn-tooltip, .sn-infotip, svg'), function (x) { x.remove(); }); return words(c);
  }
  function stackedNow(t) { return !!(t.closest('.sn-data-table--stack') && window.matchMedia && window.matchMedia(PHONE).matches); }
  function plain(t, n) {
    return t.tHead.rows.length === 1 && Array.prototype.every.call(t.rows, function (r) {
      if (Array.prototype.some.call(r.cells, function (c) { return c.rowSpan > 1; })) return false;
      if (ours(r) || r.cells.length === n) return true;
      return r.cells.length === 1 && (r.cells[0].colSpan >= n || r.cells[0].hasAttribute('data-span'));
    });
  }
  function priorities(t, ths) {
    var keep = {};
    bodyRows(t).forEach(function (r) {
      if (r.cells.length < 2) return;
      each(r.cells, function (c, i) {
        if (keep[i]) return;
        if (c.matches(KEEP_CELL)) { keep[i] = 1; return; }
        var ctl = Array.prototype.some.call(c.querySelectorAll(KEEP_CTL), function (x) { return !x.closest('.sn-data-table__more, .sn-infotip, .sn-tooltip'); });
        if (ctl) keep[i] = 1;
      });
    });
    return Array.prototype.map.call(ths, function (th, i) {
      if (i === 0 || keep[i] || th.matches(KEEP_CELL) || !width(th)) return 1;   /* width 0: the person hid it with Choose columns */
      return Math.max(1, parseInt(th.getAttribute('data-p'), 10) || 1);
    });
  }
  function dropDetail(tr) {
    var d = tr.nextElementSibling, b = tr.querySelector('.sn-data-table__more');
    if (d && ours(d)) d.remove();
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function drawDetail(t, tr) {
    var ths = head(t).cells, s = st(t), d = tr.nextElementSibling, td, dl, b = tr.querySelector('.sn-data-table__more');
    if (!d || !ours(d)) { d = document.createElement('tr'); d.className = 'sn-data-table__detail'; tr.after(d); }
    d.textContent = ''; td = d.insertCell(); td.colSpan = Math.max(1, ths.length - s.out.length);
    if (b) { if (!d.id) d.id = 'sn-fit-' + Math.random().toString(36).slice(2, 9); b.setAttribute('aria-controls', d.id); }
    dl = document.createElement('dl'); dl.className = 'sn-data-table__detail-list'; td.appendChild(dl);
    s.out.forEach(function (i) {
      var g = document.createElement('div'), k = document.createElement('dt'), v = document.createElement('dd'), c = tr.cells[i].cloneNode(true);
      k.textContent = label(ths[i], tr.cells[i]);
      each(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
      each(c.querySelectorAll('button, .sn-tooltip'), function (x) { x.remove(); });
      while (c.firstChild) v.appendChild(c.firstChild);
      if (!words(v) && !v.children.length) v.textContent = '–';
      g.appendChild(k); g.appendChild(v); dl.appendChild(g);
    });
  }
  function rowName(tr) {
    if (tr.closest('.sn-table--tree') && tr.getAttribute('data-name')) return tr.getAttribute('data-name');   /* 2.3.0: a TreeTable row (DATA-454) */
    var c = tr.querySelector('.sn-data-table__track') || tr.cells[1] || tr.cells[0];
    var x = c.cloneNode(true); each(x.querySelectorAll('.sn-sr, .sn-tooltip, .sn-cflags, button'), function (e) { e.remove(); });
    return words(x) || 'this row';
  }
  function openers(t, want) {
    var page = t.getAttribute('data-detail') === 'page';
    bodyRows(t).forEach(function (tr) {
      var b = tr.querySelector('.sn-data-table__more'), open = b && b.getAttribute('aria-expanded') === 'true';
      var host = tr.querySelector('td.sn-data-table__actions') || tr.cells[0];
      if (!want || page || !host || tr.cells.length === 1) { if (b) { dropDetail(tr); b.remove(); } return; }
      if (b) { if (open) drawDetail(t, tr); return; }
      var tree = t.classList.contains('sn-table--tree'), nm = tree && tr.cells[0].querySelector('.sn-tree__name');
      /* 2.3.0 (DATA-454): in a TreeTable the opener reads More and sits after the row's name, so a row never shows two chevrons */
      if (tree) host = tr.cells[0];
      b = document.createElement('button'); b.type = 'button'; b.className = tree ? 'sn-btn sn-btn--sm sn-btn--quiet sn-data-table__more' : 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-data-table__more';
      b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', 'More about ' + rowName(tr));
      if (tree) b.textContent = 'More'; else b.innerHTML = icon('chevron-down');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (b.getAttribute('aria-expanded') === 'true') dropDetail(tr); else { b.setAttribute('aria-expanded', 'true'); drawDetail(t, tr); }
        quiet();
      });
      if (nm) nm.appendChild(b); else host.insertBefore(b, host.firstChild);
    });
    each(t.querySelectorAll('tr.sn-data-table__detail'), function (d) {
      var p = d.previousElementSibling, b = p && p.querySelector('.sn-data-table__more');
      if (!b || b.getAttribute('aria-expanded') !== 'true') d.remove();
    });
  }
  function setOut(t, n, list) {
    var gone = {}; list.forEach(function (i) { gone[i] = 1; });
    each(t.rows, function (r) {
      if (ours(r)) { r.cells[0].colSpan = Math.max(1, n - list.length); return; }
      if (r.cells.length === 1 && n > 1) { var c = r.cells[0]; if (!c.hasAttribute('data-span')) c.setAttribute('data-span', c.colSpan); c.colSpan = Math.max(1, n - list.length); return; }
      each(r.cells, function (c, i) { if (c.classList.contains('sn-table__out') !== !!gone[i]) c.classList.toggle('sn-table__out', !!gone[i]); });
    });
    st(t).out = list.slice().sort(function (a, b) { return a - b; });
  }
  function choose(s, box) {
    var list = [], need = s.need, i;
    if (s.least <= box + SLACK) return list;
    for (i = 0; i < s.order.length && need > box + SLACK; i++) { list.push(s.order[i]); need -= s.w[s.order[i]]; }
    return list;
  }
  function leastOf(t) { t.style.width = '0'; return width(t); }
  function result(t, skipped) { var s = st(t); return { out: s.out.slice(), stacked: stackedNow(t), fits: width(t) <= room(t) + SLACK, skipped: !!skipped }; }
  function recheck(t) {
    var s = st(t);
    if (!head(t) || !s.w) return fit(t);
    if (t.querySelector('tr.sn-data-table__detail')) { openers(t, s.out.length > 0); quiet(); }
    if (stackedNow(t) || width(t) <= room(t) + SLACK) return result(t);
    return fit(t);
  }
  function fit(t, resized) {
    var y = window.scrollY, r = fitNow(t, resized);   /* measuring changes the page height for a moment: keep the reader's place */
    if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' });
    return r;
  }
  function fitNow(t, resized) {
    var h = head(t), s = st(t), n, ths, p, list = [], box, i;
    if (!h || !t.isConnected || !t.parentElement) return { out: [], stacked: false, fits: true, skipped: true };
    ths = h.cells; n = ths.length;
    if (ro && s.box !== t.parentElement) { if (s.box) ro.unobserve(s.box); s.box = t.parentElement; ro.observe(s.box); }
    if (!plain(t, n)) { quiet(); return result(t, true); }
    box = room(t); if (box <= 0) return { out: s.out.slice(), stacked: false, fits: true, skipped: true };   /* not shown yet: fitted when it is */
    if (resized === true && s.w && !s.all && !stackedNow(t) && choose(s, box).sort(function (a, b) { return a - b; }).join() === s.out.join() && width(t) <= box + SLACK) return result(t);
    s.w = null; setOut(t, n, []); t.classList.toggle('sn-table--all', s.all);
    if (!s.all && !stackedNow(t)) {
      p = priorities(t, ths);
      s.order = p.map(function (x, k) { return k; }).filter(function (k) { return p[k] > 1; }).sort(function (a, b) { return p[b] - p[a] || b - a; });
      s.least = leastOf(t);
      if (s.least > box + SLACK && s.order.length) openers(t, true);
      s.need = leastOf(t); s.w = Array.prototype.map.call(ths, width); t.style.width = '';
      list = choose(s, box); i = list.length;
      if (i) setOut(t, n, list);
      while (i < s.order.length && width(t) > box + SLACK) { list.push(s.order[i++]); setOut(t, n, list); }
    }
    t.style.width = '';
    openers(t, s.out.length > 0);
    var r = result(t); quiet(); return r;
  }
  function showAll(t, on) { st(t).all = !!on; return fit(t); }
  function outOf(t) { var h = head(t); return h ? st(t).out.map(function (i) { return label(h.cells[i]); }) : []; }
  function quiet() { if (mo) seen(mo.takeRecords(), true); }
  function seen(recs, own) {
    recs.forEach(function (r) {
      var t = r.target.nodeType === 1 && r.target.closest(T_SEL);
      if (t) { if (!own) (r.target.closest('td, th') ? typed : due).add(t); return; }
      each(r.addedNodes, function (x) { if (x.nodeType !== 1) return; if (x.matches(T_SEL)) due.add(x); each(x.querySelectorAll(T_SEL), function (y) { due.add(y); }); });
    });
    if ((due.size || typed.size) && !raf) raf = requestAnimationFrame(run);
  }
  function run() {
    raf = 0;
    var a = Array.from(due), b = Array.from(sized).filter(function (t) { return !due.has(t); }), c = Array.from(typed).filter(function (t) { return !due.has(t) && !sized.has(t); });
    due.clear(); sized.clear(); typed.clear();
    a.forEach(function (t) { if (t.isConnected) fit(t); }); b.forEach(function (t) { if (t.isConnected) fit(t, true); }); c.forEach(function (t) { if (t.isConnected) recheck(t); });
  }
  function again() { each(document.querySelectorAll(T_SEL), function (t) { due.add(t); }); if (due.size && !raf) raf = requestAnimationFrame(run); }
  function look() { var d = document.documentElement; return (d.getAttribute('data-text-size') || '') + '|' + (d.getAttribute('data-density') || ''); }
  function startTables() {
    var last = new WeakMap();
    mo = new MutationObserver(function (r) { seen(r, false); });
    mo.observe(document.body, { childList: true, subtree: true });
    if (window.ResizeObserver) ro = new ResizeObserver(function (es) {
      es.forEach(function (e) { var w = Math.round(e.contentRect.width); if (last.get(e.target) === w) return; last.set(e.target, w);
        each(e.target.children, function (c) { if (c.matches(T_SEL)) sized.add(c); }); });
      if (sized.size && !raf) raf = requestAnimationFrame(run);
    });
    each(document.querySelectorAll(T_SEL), function (t) { fit(t); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (window.matchMedia) { var mq = window.matchMedia(PHONE); if (mq.addEventListener) mq.addEventListener('change', again); }
    var size = look();   /* Text size and Density change every column's width */
    new MutationObserver(function () { var x = look(); if (x !== size) { size = x; again(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-density'] });
  }

  /* ---- SongNodes.fit: an open popover stays inside the screen and inside the dialog or side sheet that holds it (LAY-204) */
  var F_SEL = ['.sn-popover', '.sn-overflow-menu__menu', '.sn-context-menu', '.sn-data-table__chooser-pop'];
  var fpend = 0, fmo = null;
  function gutter() { var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-4')); return isFinite(v) ? v : 16; }
  function shown(el) {
    if (!el || !el.isConnected || el.hidden) return false;
    if (el.checkVisibility && !el.checkVisibility()) return false;
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function frame(el) {
    var pad = gutter(), f = { left: pad, top: 0, right: window.innerWidth - pad, bottom: window.innerHeight };
    var box = el.closest && el.closest('.sn-dialog__body, .sn-side-sheet__body');
    if (box) { var b = box.getBoundingClientRect(); f.left = Math.max(f.left, b.left); f.right = Math.min(f.right, b.left + box.clientLeft + box.clientWidth); }
    return f;
  }
  function place(el) {
    if (!shown(el)) return 0;
    var pos = getComputedStyle(el).position;
    if (pos === 'fixed' && el.closest('.sn-date-range')) return 0;   /* a bottom sheet on a phone: placed by its own rules */
    el.style.translate = ''; el.style.maxHeight = '';
    var f = frame(el), r = el.getBoundingClientRect(), dx = 0;
    if (r.right > f.right) dx = f.right - r.right;
    if (r.left + dx < f.left) dx = f.left - r.left;
    if (dx) el.style.translate = Math.round(dx) + 'px 0';
    if ((pos === 'absolute' || pos === 'fixed') && r.bottom > f.bottom && r.top < f.bottom) {
      el.style.maxHeight = Math.floor(Math.max(f.bottom - r.top - gutter(), 120)) + 'px'; el.style.overflowY = 'auto';
    }
    return dx;
  }
  function placeAll() { fpend = 0; each(document.querySelectorAll(F_SEL.join(',')), function (el) { if (shown(el)) place(el); }); if (fmo) fmo.takeRecords(); }
  function soon() { if (!fpend) fpend = requestAnimationFrame(placeAll); }
  function watch(sel) { if (sel && F_SEL.indexOf(sel) < 0) F_SEL.push(sel); soon(); }
  function startFit() {
    fmo = new MutationObserver(function (list) {
      var sel = F_SEL.join(',');
      for (var i = 0; i < list.length; i++) { var t = list[i].target; if (t.nodeType === 1 && (t.matches(sel) || t.querySelector(sel) || t.closest(sel))) { soon(); return; } }
    });
    fmo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'aria-expanded'] });
    window.addEventListener('resize', soon); soon();
  }

  /* ---- SongNodes.arrive: ArrivalHighlight (NAV-238 to NAV-247) ---------------------------------------------------------- */
  var PARAM = 'item', HOLD = 1000, FADE = 3000, PAD = 60;
  var STUCK = '[data-focus-stuck], .sn-app-header, .sn-table thead';
  var stats = { arrivals: 0, found: 0, missing: 0, interrupted: 0, activeId: null }, active = { el: null, holdT: 0, fadeT: 0, addedTab: false }, seq = 0;
  function ms(name, dflt) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); var n = parseFloat(v); return isFinite(n) ? (/ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n) : dflt; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function readId(o) {
    o = o || {}; var params = (o.params && o.params.length ? o.params.slice() : [PARAM]); if (params.indexOf(PARAM) < 0) params.unshift(PARAM);
    function q(search) { try { var sp = new URLSearchParams(search); for (var i = 0; i < params.length; i++) { var v = sp.get(params[i]); if (v != null && norm(v)) return norm(v); } } catch (e) {} return ''; }
    var v = q(location.search); if (v) return v;
    var h = String(location.hash || '').replace(/^#/, ''); return h.indexOf('=') >= 0 ? q('?' + h) : '';
  }
  function url(href, id, extra) {
    try {
      var u = new URL(href || location.href, location.href), c = norm(id);
      if (c) u.searchParams.set(PARAM, c); else u.searchParams.delete(PARAM);
      if (extra) Object.keys(extra).forEach(function (k) { if (extra[k] == null || extra[k] === '') u.searchParams.delete(k); else u.searchParams.set(k, String(extra[k])); });
      return href && !/^[a-z]+:/i.test(href) && href.charAt(0) !== '/' ? u.pathname.split('/').pop() + u.search + u.hash : u.toString();
    } catch (e) { return String(href || ''); }
  }
  function clearHi(interrupt) {
    clearTimeout(active.holdT); clearTimeout(active.fadeT); active.holdT = active.fadeT = 0;
    if (active.el) {
      if (interrupt) stats.interrupted += 1;
      active.el.classList.remove('sn-arrived', 'sn-arrived--fade');
      if (active.addedTab && active.el.getAttribute('tabindex') === '-1') active.el.removeAttribute('tabindex');
      active.el = null; active.addedTab = false;
    }
    stats.activeId = null;
  }
  function dropMissing() { each(document.querySelectorAll('[data-arrive-missing]'), function (e) { e.remove(); }); }
  function findItem(x, o) {
    if (!x) return null; if (x.nodeType === 1) return x;
    var id = norm(x); if (!id) return null;
    if (o && o.find) { var c = o.find(id); if (c) return c; }
    var scope = (o && o.root) || document, attrs = ['data-arrive-id', 'data-focus-item', 'data-track-id', 'data-id'];
    for (var i = 0; i < attrs.length; i++) { var l = scope.querySelectorAll('[' + attrs[i] + ']'); for (var j = 0; j < l.length; j++) if (l[j].getAttribute(attrs[i]) === id) return l[j]; }
    var byId = document.getElementById(id); return byId && (scope === document || scope.contains(byId)) ? byId : null;
  }
  function reveal(target) {
    var chain = []; for (var n = target; n && n !== document.documentElement; n = n.parentElement) chain.push(n);
    for (var i = chain.length - 1; i >= 0; i--) {
      var c = chain[i];
      if (c.tagName === 'DETAILS' && !c.open) c.open = true;
      if (c.hidden && (c.getAttribute('role') === 'tabpanel' || c.hasAttribute('data-arrive-reveal'))) {
        var tab = c.id ? document.querySelector('[aria-controls="' + c.id.replace(/"/g, '\\"') + '"]') : null;
        if (tab && tab.getAttribute('aria-selected') !== 'true' && tab.getAttribute('aria-pressed') !== 'true') { try { tab.click(); } catch (e) {} }
        if (c.hidden) c.hidden = false;
      }
    }
  }
  function visible(node) {
    if (!node || !document.contains(node)) return false;
    for (var c = node; c && c.nodeType === 1; c = c.parentElement) {
      var cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden' || c.hidden || c.hasAttribute('inert')) return false;
      if (c.tagName === 'DETAILS' && !c.open) { var sm = c.querySelector(':scope > summary'); if (!sm || (node !== sm && !sm.contains(node))) return false; }
    }
    return node.getClientRects().length > 0;
  }
  function stuckTop() {
    var vh = window.innerHeight, h = 0;
    each(document.querySelectorAll(STUCK), function (n) {
      if (!visible(n)) return; var p = getComputedStyle(n).position;
      var r = n.getBoundingClientRect(); if ((p === 'sticky' || p === 'fixed' || n.tagName === 'THEAD') && r.top <= 1 && r.bottom > 0 && r.bottom < vh * 0.5) h = Math.max(h, Math.round(r.bottom));
    });
    return h;
  }
  function bottomFloat() {
    var vh = window.innerHeight, h = 0;
    each(document.querySelectorAll('[data-float], .sn-toast__region'), function (n) {
      if (!visible(n) || getComputedStyle(n).position !== 'fixed') return; var r = n.getBoundingClientRect();
      if (r.bottom >= vh - 2 && r.top > vh * 0.5) h = Math.max(h, Math.round(vh - r.top));
    });
    return Math.min(120, h);
  }
  function intoView(target) {
    var gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-2')) || 8;
    var box = target.closest('.sn-dialog__body, .sn-side-sheet__body, .sn-data-table__box, .sn-tablebox');
    if (box && box.scrollHeight > box.clientHeight + 1) {
      var br = box.getBoundingClientRect(), er = target.getBoundingClientRect(), head = 0;
      var th = box.querySelector(':scope > table > thead'); if (th) head = th.getBoundingClientRect().height;
      if (er.top < br.top + head + gap || er.bottom > br.bottom - gap) box.scrollTo({ top: Math.max(0, Math.round(box.scrollTop + (er.top - br.top) - head - gap)), behavior: 'instant' });
      if (box.closest('.sn-dialog, .sn-side-sheet')) return;
      target = box;
    }
    var vh = window.innerHeight, topClear = stuckTop() + gap, bottomClear = vh - bottomFloat() - gap, r = target.getBoundingClientRect();
    if (r.top < topClear || r.bottom > bottomClear) {
      var roomV = Math.max(0, bottomClear - topClear), off = r.height < roomV ? Math.min(Math.round((roomV - r.height) * 0.2), 64) : 0;
      var maxY = Math.max(0, document.documentElement.scrollHeight - vh);
      window.scrollTo({ top: Math.max(0, Math.min(maxY, Math.round(window.scrollY + r.top - topClear - off))), left: window.scrollX, behavior: 'instant' });
    }
  }
  function focusables(n) { return !!n && !n.disabled && (n.hasAttribute('tabindex') || n.matches('a[href], button, input, select, textarea, summary, [contenteditable]')); }
  function nameOf(target, o) {
    if (o && o.getName) { var c = norm(o.getName(target)); if (c) return c; }
    var a = norm(target.getAttribute('data-arrive-label') || target.getAttribute('aria-label')); if (a) return a;
    var h = target.querySelector('.sn-track-cell__title, h1, h2, h3, h4, b, strong, td, th');
    return (norm(h ? h.textContent : target.textContent) || norm(target.textContent)).slice(0, 120);
  }
  function highlight(target, id) {
    clearHi(true); dropMissing();
    active.el = target; stats.activeId = id || target.getAttribute('data-arrive-id') || target.id || ''; stats.found += 1;
    target.classList.remove('sn-arrived', 'sn-arrived--fade'); void target.offsetWidth; target.classList.add('sn-arrived');
    var hold = ms('--live-arrive-hold', HOLD), fade = ms('--live-arrive-fade', FADE);
    if (reduced()) { active.fadeT = setTimeout(function () { if (active.el === target) clearHi(false); }, hold + fade); return; }
    active.holdT = setTimeout(function () { if (active.el === target && !reduced()) target.classList.add('sn-arrived--fade'); }, hold);
    active.fadeT = setTimeout(function () { if (active.el === target) clearHi(false); }, hold + fade + PAD);
  }
  function focusOn(target) {
    if (!focusables(target)) { target.setAttribute('tabindex', '-1'); active.addedTab = true; }
    try { target.focus({ preventScroll: true }); } catch (e) {}
  }
  function missing(id, o) {
    clearHi(true); dropMissing(); stats.missing += 1;
    var lab = norm(id) || 'That item', msg = o && o.missingMessage ? norm(o.missingMessage(lab)) : lab + ' is not on this page.';
    var host = (o && o.noticeHost) || document.querySelector('main') || document.body;
    var b = document.createElement('div'); b.className = 'sn-banner'; b.setAttribute('data-status', 'warn'); b.setAttribute('role', 'status'); b.setAttribute('tabindex', '-1'); b.setAttribute('data-arrive-missing', lab);
    b.innerHTML = '<span class="sn-banner__icon">' + icon('triangle-alert') + '</span><div class="sn-banner__body"><p class="sn-banner__content"><span class="sn-banner__title">Not on this page.</span> ' + esc(msg) + '</p></div>' +
      '<button type="button" class="sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-banner__dismiss" aria-label="Dismiss: ' + esc(lab) + ' not on this page">' + icon('x') + '</button>';
    b.querySelector('.sn-banner__dismiss').addEventListener('click', function () { b.remove(); });
    host.insertBefore(b, host.firstChild); intoView(b);
    try { b.focus({ preventScroll: true }); } catch (e) {}
    say(msg);
    return { ok: false, el: null, id: lab, reason: 'missing', notice: b };
  }
  function go(x, o) {
    o = o || {}; var my = ++seq;
    var id = x && x.nodeType === 1 ? (x.getAttribute('data-arrive-id') || x.getAttribute('data-focus-item') || x.id || '') : norm(x);
    if (!id && !(x && x.nodeType === 1)) return Promise.resolve({ ok: false, el: null, id: '', reason: 'empty' });
    stats.arrivals += 1;
    var el = findItem(x, o); if (el) reveal(el);
    var p = (!el || !visible(el)) && o.reveal ? Promise.resolve().then(function () { return o.reveal(id, { find: function (q) { return findItem(q || id, o); }, open: reveal }); }).then(function (r) { return r && r.nodeType === 1 ? r : findItem(x, o); }) : Promise.resolve(el);
    return p.then(function (t) {
      if (my !== seq) return { ok: false, el: null, id: id, reason: 'superseded' };
      if (t) reveal(t);
      if (!t || !visible(t)) return missing(id, o);
      intoView(t); highlight(t, id); focusOn(t);
      var name = nameOf(t, o) || id; say(name);
      return { ok: true, el: t, id: id, name: name, reason: 'highlighted' };
    });
  }
  function mount(o) {
    o = o || {}; var alive = true, ready = !o.wait, cur = o.id != null ? norm(o.id) : readId(o), done = !cur;
    function consume() { if (!alive || !ready || done) return Promise.resolve(null); done = true; return go(cur, o); }
    function to(x, c) {
      if (!alive) return Promise.resolve({ ok: false, el: null, id: '', reason: 'destroyed' });
      var next = x && x.nodeType === 1 ? x : norm(x); if (!next) return Promise.resolve({ ok: false, el: null, id: '', reason: 'empty' });
      cur = next; done = false;
      if (!ready && !(c && c.now)) return Promise.resolve({ ok: true, el: null, id: String(next), reason: 'waiting' });
      done = true; return go(next, c ? Object.assign({}, o, c) : o);
    }
    function onUrl() { var n = readId(o); if (n && n !== cur) to(n, { now: ready }); }
    function onClick(e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-arrive-to]') : null; if (!t) return;
      if (t.tagName === 'A' && t.getAttribute('target') === '_blank') return;
      var d = norm(t.getAttribute('data-arrive-to')); if (!d) return; e.preventDefault(); to(d, { now: true });
    }
    if (o.listen !== false) { window.addEventListener('hashchange', onUrl); window.addEventListener('popstate', onUrl); }
    if (o.links !== false) document.addEventListener('click', onClick);
    if (ready && cur) Promise.resolve().then(consume);
    return {
      ready: function () { ready = true; return consume(); },
      go: to,
      clear: function () { clearHi(false); dropMissing(); },
      pending: function () { return !done; },
      current: function () { return stats.activeId; },
      destroy: function () {
        alive = false; clearHi(false); dropMissing();
        window.removeEventListener('hashchange', onUrl); window.removeEventListener('popstate', onUrl); document.removeEventListener('click', onClick);
      }
    };
  }

  /* ---- CardFlag --ask: every decision flag fades in step, whenever it was drawn or shown again (CFL-035) ---------------- */
  function startAsk() {
    document.addEventListener('animationstart', function (e) {
      if (e.animationName !== 'sn-ask' || !e.target.getAnimations) return;
      e.target.getAnimations().forEach(function (a) { if (a.animationName === 'sn-ask') a.startTime = 0; });
    }, true);
  }

  S.tableFit = { version: '1.1.0', fit: function (t) { return fit(t); }, showAll: showAll, out: outOf, refit: again };
  S.fit = { version: '1.0.0', place: place, frame: frame, watch: watch };
  S.arrive = { version: '1.0.0', PARAM: PARAM, readId: readId, url: url, go: go, mount: mount,
    clear: function () { clearHi(false); dropMissing(); }, stats: function () { return Object.assign({}, stats); } };
  function start() { startTables(); startFit(); startAsk(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* SongNodes 2.3.0 (19 Dec 2026), ported from Bean Alliance LS_TREE 1.0.0: SongNodes.tree draws TreeTable, a DataTable whose rows
   have sub-items (a track and its versions, a release and its tracks), as banded groups, and its card view (DATA-436 to DATA-453).
   No styles of its own (bundle.css, 69-tree-one-box.css), no network. Kept on this device (localStorage "sn-tree:<data-tree>"): the view and
   what is closed.

   <div class="sn-treeview" data-tree="library-versions" data-unit="version|versions">
     .sn-seg[data-tree-view] > button[data-view=table|cards]   the Table / Cards switch, when the page offers Cards
     button[data-tree-act=expand|collapse]                     Expand all, Collapse all
     .sn-tablebox.sn-data-table__box > table.sn-table.sn-table--tree   one tbody a top-level item; its rows carry data-level 0, 1, 2,
                                                               data-id and data-name; the first cell is a th holding the name only
       thead th[data-card="1"]  a key field of the item's card   [data-card="2"]  also of its sub-items   [data-card="act"]  row actions
   The script adds the toggle, the count, the indent, the parent path, the scopes and the cards; the page writes none of them.

   SongNodes.tree.filter(table, fn)   show the rows fn(tr) accepts, with their parents, opened; null shows all; returns { shown, total }
   SongNodes.tree.sort(table, cmp)    cmp(trA, trB), within each level; kept when the page redraws its rows
   SongNodes.tree.all(table, open)    Expand all (true) or Collapse all (false)
   SongNodes.tree.view(table, name)   'table' or 'cards'; without a name, the view shown now
   SongNodes.tree.draw(table)         draw now; rows the page adds, removes or redraws are drawn by themselves */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tree || typeof document === 'undefined') return;
  var T_SEL = 'table.sn-table.sn-table--tree', DEEPEST = 2, KEY = 'sn-tree:';
  var state = new WeakMap(), due = new Set(), raf = 0, mo = null, uid = 0;
  var small = window.matchMedia ? window.matchMedia('(max-width: 767.98px)') : { matches: false };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var words = function (e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); };
  function icon(name) { try { return S.icon ? S.icon(name, { size: 16 }) : ''; } catch (e) { return ''; } }
  function set(e, k, v) { if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); }
  function text(e, s) { if (e.textContent !== s) e.textContent = s; }
  function hide(e, on) { if (e.hidden !== on) e.hidden = on; }
  function make(tag, cls, s) { var e = document.createElement(tag); if (cls) e.className = cls; if (s) e.textContent = s; return e; }
  function wrapOf(t) { return t.closest('.sn-treeview'); }
  function ours(tr) { return tr.classList.contains('sn-data-table__detail'); }   /* SongNodes.tableFit's detail row */

  function st(t) {
    var s = state.get(t), w, k, got = null;
    if (s) return s;
    w = wrapOf(t); k = (w && w.getAttribute('data-tree')) || t.getAttribute('data-tree') || '';
    try { got = k && JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { got = null; }
    got = got || {};
    s = { key: k, view: got.view === 'cards' ? 'cards' : 'table', closed: new Set(got.closed || []), open: new Set(got.open || []), fn: null, flip: new Set(), cmp: null };
    state.set(t, s); return s;
  }
  function save(s) { if (s.key) try { localStorage.setItem(KEY + s.key, JSON.stringify({ view: s.view, closed: Array.from(s.closed), open: Array.from(s.open) })); } catch (e) { /* not kept on this device: the page still works */ } }

  /* every row as an item with its parent and sub-items; a row is never more than one level below the row above it */
  function items(t) {
    var list = [];
    each(t.tBodies, function (b) {
      var up = [];
      each(b.rows, function (tr) {
        if (ours(tr) || (tr.cells.length === 1 && tr.cells[0].colSpan > 1)) return;
        var lv = Math.min(DEEPEST, up.length, Math.max(0, parseInt(tr.getAttribute('data-level'), 10) || 0));
        var it = { tr: tr, body: b, lv: lv, up: lv ? up[lv - 1] : null, kids: [], below: 0, seen: 0 }, p;
        up.length = lv; up.push(it); list.push(it);
        it.name = tr.getAttribute('data-name') || words(tr.cells[0]); if (!tr.getAttribute('data-name')) tr.setAttribute('data-name', it.name);
        it.id = tr.getAttribute('data-id') || it.name;
        if (it.up) it.up.kids.push(it);
        for (p = it.up; p; p = p.up) p.below++;
      });
    });
    return list;
  }
  function unit(t, n) { var w = wrapOf(t), u = ((w && w.getAttribute('data-unit')) || t.getAttribute('data-unit') || 'sub-item|sub-items').split('|'); return n === 1 ? u[0] : u[1] || u[0]; }
  function countOf(t, it) { return (st(t).fn && it.seen !== it.below ? it.seen + ' of ' : '') + it.below + ' ' + unit(t, it.below); }
  function isOpen(s, it) { return s.fn ? !s.flip.has(it.id) : small.matches ? s.open.has(it.id) : !s.closed.has(it.id); }
  function turn(t, it) {
    var s = st(t), x = s.fn ? s.flip : small.matches ? s.open : s.closed;
    if (x.has(it.id)) x.delete(it.id); else x.add(it.id);
    if (!s.fn) save(s);
  }

  function nameCell(t, it) {
    var c = it.tr.cells[0], line = c.firstElementChild, n, slot, b, e;
    if (!line || !line.classList.contains('sn-tree__line')) {
      n = make('span', 'sn-tree__name'); e = make('span', 'sn-tree__label'); while (c.firstChild) e.appendChild(c.firstChild); n.appendChild(e);
      each(e.querySelectorAll(':scope > .sn-data-table__more'), function (m) { n.appendChild(m); });   /* SongNodes.tableFit's More stays after the name */
      line = make('span', 'sn-tree__line'); line.appendChild(make('span', 'sn-tree__slot')); line.appendChild(n); c.appendChild(line);
    }
    slot = line.firstElementChild; n = slot.nextElementSibling; b = slot.firstElementChild;
    if (it.kids.length && !b) {
      b = make('button', 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-tree__toggle'); b.type = 'button'; b.innerHTML = icon('chevron-right');
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var now = items(t).filter(function (x) { return x.tr === it.tr; })[0];
        if (now) { turn(t, now); draw(t); }
      });
      slot.appendChild(b);
    } else if (!it.kids.length && b) b.remove();
    e = n.querySelector(':scope > .sn-tree__path');
    if (it.up) { if (!e) { e = make('span', 'sn-tree__path'); e.setAttribute('aria-hidden', 'true'); n.insertBefore(e, n.firstChild); } text(e, it.up.id + ' ›'); } else if (e) e.remove();
    e = n.querySelector(':scope > .sn-tree__count');
    if (it.kids.length) { if (!e) { e = make('span', 'sn-tree__count'); n.insertBefore(e, n.querySelector(':scope > .sn-data-table__more')); } text(e, countOf(t, it)); } else if (e) e.remove();
    e = n.querySelector(':scope > .sn-tree__of');
    if (it.up) { if (!e) { e = make('span', 'sn-sr sn-tree__of'); n.appendChild(e); } text(e, ', ' + unit(t, 1) + ' of ' + it.up.name); } else if (e) e.remove();
    if (c.tagName === 'TH') set(c, 'scope', it.kids.length && !it.lv ? 'rowgroup' : 'row');
    set(it.tr, 'data-level', it.lv);
  }

  function match(t, list) {
    var s = st(t), hits = 0;
    list.forEach(function (it) { it.on = it.hit = !s.fn || !!s.fn(it.tr); if (it.hit) hits++; });
    list.forEach(function (it) { if (it.hit) for (var p = it.up; p; p = p.up) p.on = true; });
    list.forEach(function (it) { if (it.on) for (var p = it.up; p; p = p.up) p.seen++; });
    return { shown: hits, total: list.length };
  }
  function order(t) {
    var s = st(t), list, tops, was, now = [];
    if (!s.cmp) return;
    function sorted(a) { return a.slice().sort(function (x, y) { return s.cmp(x.tr, y.tr); }); }
    function walk(a, out) { sorted(a).forEach(function (i) { out.push(i.tr); walk(i.kids, out); }); return out; }
    list = items(t); was = list.map(function (i) { return i.tr; });
    tops = sorted(list.filter(function (i) { return !i.up; }));
    walk(tops, now);
    if (now.every(function (tr, i) { return tr === was[i]; })) return;
    tops.forEach(function (top) {
      walk([top], []).forEach(function (tr) { var d = tr.nextElementSibling; top.body.appendChild(tr); if (d && ours(d)) top.body.appendChild(d); });
      t.insertBefore(top.body, t.tFoot || null);
    });
  }

  function draw(t) {
    var s = st(t), w = wrapOf(t), list, res;
    if (mo) seen(mo.takeRecords());
    due.delete(t);
    order(t); list = items(t); res = match(t, list);
    list.forEach(function (it) {
      nameCell(t, it);
      var b = it.tr.querySelector('.sn-tree__toggle'), off = !it.on, d = it.tr.nextElementSibling, p;
      for (p = it.up; p && !off; p = p.up) off = !isOpen(s, p);
      hide(it.tr, off);
      if (d && ours(d)) hide(d, off);
      if (b) {
        set(b, 'aria-expanded', isOpen(s, it)); set(b, 'aria-label', countOf(t, it) + ' of ' + it.name);
        set(b, 'aria-controls', it.kids.map(function (k) { return k.tr.id || (k.tr.id = 'sn-tree-row-' + (++uid)); }).join(' '));
        hide(b, !it.seen);
      }
      if (!it.lv) { hide(it.body, !it.on); if (it.body.classList.contains('sn-tree__group') !== !!it.kids.length) it.body.classList.toggle('sn-tree__group', !!it.kids.length); }
    });
    if (w) {
      set(w, 'data-view', s.view);
      each(w.querySelectorAll('.sn-seg[data-tree-view] > button[data-view]'), function (b) { set(b, 'aria-pressed', b.getAttribute('data-view') === s.view); });
      cards(t, w, list);
    }
    if (mo) mo.takeRecords();   /* our own writes never ask for another drawing */
    return res;
  }

  /* ---- the card view: built from the table's rows, so both views always hold the same data */
  function copy(from, into) {
    var c = from.cloneNode(true), was = from.querySelectorAll('button');
    each(c.querySelectorAll('button'), function (b, i) { b.addEventListener('click', function (ev) { ev.stopPropagation(); if (was[i]) was[i].click(); }); });   /* the row's own button does the work */
    each(c.querySelectorAll('.sn-tree__path, .sn-tree__count, .sn-tree__of, .sn-data-table__more, .sn-infotip, .sn-sugact__tip, .sn-ract-menu'), function (x) { x.remove(); });
    each(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    each(c.querySelectorAll('[aria-describedby]'), function (x) { x.removeAttribute('aria-describedby'); });
    while (c.firstChild) into.appendChild(c.firstChild);
    return into;
  }
  function label(th) { if (th.getAttribute('data-label')) return th.getAttribute('data-label'); var c = th.cloneNode(true); each(c.querySelectorAll('button, .sn-sr, .sn-tooltip, .sn-infotip, svg'), function (x) { if (x.tagName === 'BUTTON') x.replaceWith(document.createTextNode(words(x))); else x.remove(); }); return words(c); }
  function fill(box, t, it) {
    var ths = t.tHead.rows[t.tHead.rows.length - 1].cells, dl = make('dl', 'sn-tree-card__fields'), acts = make('div', 'sn-tree-card__acts');
    each(ths, function (th, i) {
      var k = th.getAttribute('data-card'), c = it.tr.cells[i], g, v;
      if (!i || !k || !c) return;
      if (k === 'act') { copy(c, acts); return; }
      if (it.lv && k !== '2') return;
      v = copy(c, make('dd')); if (!words(v) && !v.children.length) { if (it.lv) return; v.textContent = '–'; }
      g = make('div'); g.appendChild(make('dt', '', label(th))); g.appendChild(v); dl.appendChild(g);
    });
    if (dl.children.length) box.appendChild(dl);
    if (acts.children.length) box.appendChild(acts);
  }
  function sublist(t, it) {
    var ul = make('ul', 'sn-tree-card__list');
    it.kids.forEach(function (k) {
      if (!k.on) return;
      var li = make('li'); li.appendChild(copy(k.tr.cells[0].querySelector('.sn-tree__name'), make('div', 'sn-tree-card__name')));
      fill(li, t, k); if (k.seen) li.appendChild(sublist(t, k)); ul.appendChild(li);
    });
    return ul;
  }
  function cards(t, w, list) {
    var s = st(t), box = w.querySelector(':scope > .sn-tree-cards'), at = -1, sel = 'button, a[href]', phone = small.matches;
    if (!phone && s.view !== 'cards') { if (box) box.remove(); return; }
    if (!box) { box = make('div', 'sn-tree-cards'); w.appendChild(box); }
    if (box.contains(document.activeElement)) at = Array.prototype.indexOf.call(box.querySelectorAll(sel), document.activeElement);
    box.textContent = '';
    list.forEach(function (it) {
      if (it.lv || !it.on) return;
      var a = make('article', 'sn-card sn-tree-card' + (it.kids.length ? ' sn-tree-card--group' : '')), hd = make('div', 'sn-tree-card__head'), h = make('h3', 'sn-tree-card__title'), b, ul;
      copy(it.tr.cells[0].querySelector('.sn-tree__name'), h); hd.appendChild(h); a.appendChild(hd);
      if (it.kids.length && !(phone && it.seen)) hd.appendChild(make('span', 'sn-tree__count', countOf(t, it)));
      fill(a, t, it);
      if (it.seen) {
        ul = sublist(t, it); ul.id = 'sn-tree-list-' + (++uid); ul.hidden = !isOpen(s, it);
        b = make('button', phone ? 'sn-tree-card__more' : 'sn-btn sn-btn--sm sn-btn--icon sn-btn--quiet sn-tree__toggle'); b.type = 'button';
        if (phone) b.appendChild(make('span', '', countOf(t, it)));
        b.insertAdjacentHTML('beforeend', icon('chevron-right'));
        b.setAttribute('aria-label', countOf(t, it) + ' of ' + it.name); b.setAttribute('aria-expanded', !ul.hidden); b.setAttribute('aria-controls', ul.id);
        b.addEventListener('click', function () { turn(t, it); draw(t); });
        if (phone) a.appendChild(b); else hd.insertBefore(b, h);
        a.appendChild(ul);
      }
      box.appendChild(a);
    });
    at = at >= 0 && box.querySelectorAll(sel)[at]; if (at) at.focus({ preventScroll: true });
  }

  function filter(t, fn) { var s = st(t); s.fn = fn || null; s.flip.clear(); return draw(t); }
  function sort(t, cmp) { st(t).cmp = cmp || null; draw(t); }
  function all(t, open) {
    var s = st(t), ids = items(t).filter(function (i) { return i.kids.length; }).map(function (i) { return i.id; });
    if (s.fn) s.flip = new Set(open ? [] : ids);
    else { if (small.matches) s.open = new Set(open ? ids : []); else s.closed = new Set(open ? [] : ids); save(s); }
    draw(t);
  }
  function view(t, name) {
    var s = st(t);
    if (name && name !== s.view) {
      s.view = name === 'cards' ? 'cards' : 'table'; save(s); draw(t);
      if (s.view === 'table' && S.tableFit && t.classList.contains('sn-table--fit')) S.tableFit.fit(t);
    }
    return small.matches ? 'cards' : s.view;
  }

  function fitted(n) { return n.nodeType === 1 && n.matches('.sn-data-table__more, .sn-data-table__detail'); }   /* SongNodes.tableFit's own rows and buttons */
  function seen(recs) {
    recs.forEach(function (r) {
      var e = r.target.nodeType === 1 ? r.target : r.target.parentElement, t = e && e.closest(T_SEL);
      if (t) { if (!e.closest('.sn-data-table__detail') && !(r.type === 'childList' && Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).every(fitted))) due.add(t); return; }
      each(r.addedNodes, function (x) { if (x.nodeType !== 1) return; if (x.matches(T_SEL)) due.add(x); each(x.querySelectorAll(T_SEL), function (y) { due.add(y); }); });
    });
    if (due.size && !raf) raf = requestAnimationFrame(run);
  }
  function run() { raf = 0; Array.from(due).forEach(function (t) { due.delete(t); if (t.isConnected) draw(t); }); }
  function every() { each(document.querySelectorAll(T_SEL), draw); }
  function start() {
    mo = new MutationObserver(seen);
    mo.observe(document.body, { childList: true, characterData: true, subtree: true });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tree-act], .sn-seg[data-tree-view] > button[data-view]'), w = b && b.closest('.sn-treeview'), t = w && w.querySelector(T_SEL);
      if (!t) return;
      if (b.getAttribute('data-tree-act')) all(t, b.getAttribute('data-tree-act') === 'expand'); else view(t, b.getAttribute('data-view'));
    });
    if (small.addEventListener) small.addEventListener('change', every);
    every();
  }

  S.tree = { version: '1.0.0', draw: draw, filter: filter, sort: sort, all: all, view: view };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* SongNodes 2.3.0 (19 Dec 2026), ported from Bean Alliance InfoTip v1.5 (ITP-091): SongNodes.oneBox, one hover shows one box (FBK-230, FBK-231).
   The browser draws its own small box from a title attribute, on top of a tip, also from a title further up the page. When the pointer or
   keyboard focus reaches a control with its own tip (an InfoTip or CardFlag button, an icon action), its title goes: words the tip does not
   have move into the tip, the name stays in (or moves to) aria-label, and an empty title on the control's wrapper stops one further up.
   No styles, no network, no storage. SongNodes.oneBox.quiet(control) does the same at once; linters/check_hover.js finds the rest. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.oneBox || typeof document === 'undefined') return;
  var PAIRS = [
    ['.sn-infotip', ':scope > .sn-infotip__btn', ':scope > .sn-infotip__tip, :scope > .sn-infotip__panel'],
    ['.sn-sugact__item', ':scope > .sn-sugact__btn', ':scope > .sn-sugact__tip']
  ];
  var WRAPS = PAIRS.map(function (p) { return p[0]; }).join(', ');
  function trim(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function parts(w) {
    for (var i = 0; i < PAIRS.length; i++) if (w.matches(PAIRS[i][0])) return [w.querySelector(PAIRS[i][1]), w.querySelector(PAIRS[i][2])];
    return [null, null];
  }
  function quiet(w) {
    if (!w || !w.matches || !w.matches(WRAPS)) w = w && w.closest ? w.closest(WRAPS) : null;
    if (!w) return false;
    var p = parts(w), b = p[0], t = p[1]; if (!b || !t) return false;
    if (b.hasAttribute('title')) {
      var h = trim(b.getAttribute('title')), a = trim(b.getAttribute('aria-label')), bare = h.replace(/[.\u2026]+$/, '');
      if (h && !a && !trim(b.textContent)) b.setAttribute('aria-label', h);
      if (bare && h !== a && trim(t.textContent).toLowerCase().indexOf(bare.toLowerCase()) < 0) t.insertBefore(document.createTextNode(bare + '. '), t.firstChild);
      b.removeAttribute('title');
    }
    if (w.getAttribute('title') !== '') w.setAttribute('title', '');
    return true;
  }
  ['mouseover', 'focusin'].forEach(function (n) {
    window.addEventListener(n, function (e) { var w = e.target && e.target.closest ? e.target.closest(WRAPS) : null; if (w) quiet(w); }, true);
  });
  S.oneBox = { version: '1.0.0', quiet: quiet };
})();

/* SongNodes 2.4.0 (19 Dec 2026), ported from Bean Alliance LS_LIST 1.0.0: SongNodes.listEditor, the one editor of a short list that other
   pages choose from (genres, mood words, skip reasons), and the functions every reading page uses on the same file (INP-482 to INP-518).
   2.6.0 (20 Dec 2026), ported from Bean Alliance LS_LIST 1.1.0 (LED-038): SongNodes.listEditor 1.1.0, a field may carry p, its column's
   data-p for SongNodes.tableFit (INP-521): 1 keeps it on a narrow screen, a higher number steps it out sooner; left out, it stays 2.
   No styles of its own (bundle.css, 70-list-editor.css), no network, no storage: the page reads and writes the file.

   THE FILE  { v: 1, rows: [{ id, name, retired, into, aka, locked, def, ...the page's own fields }], log: [{ at, by, type, id, name, was, now, why }] }
     rows are in the list's order; id never changes; retired keeps a row for old records; into is the id a merged row now reads as;
     aka holds earlier names, so a record that stored a name still finds its row; locked: a row the software acts on (renamed, never retired
     or merged), true or the reason in words; def: a setting's default values ({ value: 30 }).
   FOR A READING PAGE (no DOM)
     SongNodes.listEditor.seed(list)            the file made from a list that was in code: ['UK garage', …] or [{ id, name, … }, …]
     SongNodes.listEditor.choices(file, held)   the rows to offer, in order; held = the value a record holds, offered too when it is retired
     SongNodes.listEditor.find(file, value)     the row a stored id or name means today, after renames and merges; null when unknown
     SongNodes.listEditor.label(file, value)    its name, else the stored value itself
     SongNodes.listEditor.apply(file, event)    the file with one change made; throws an Error with .code (duplicate, gone, last, locked, empty)
   FOR THE OWNER PAGE
     SongNodes.listEditor.mount(host, o) -> { draw(file), file(), el }    o:
       noun, nouns      'genre', 'genres'
       file             the file read, or seed(...) when there is none yet
       person()         the signed-in person's name; '' when nobody is signed in (then nothing can be saved)
       canEdit          false for someone who may not change the list (a viewer with a shared link): no button is drawn
       onSave(event)    read the file again, apply(thatFile, event), write it, and return it (or a Promise of it). A throw or a rejection
                        keeps the dialog open with its words; an error from apply is said in words
       fields           [{ key, label, type: 'text' | 'number' | 'select' | 'check', options: [[value, words]], unit, min, max, required, tip, p }]
                        p: the column's data-p for SongNodes.tableFit (1 never steps out; left out, 2) (INP-521)
       uses(row)        how many records use the row (a number), or words; left out, no Used by column
       unit             'track|tracks', the records uses() counts; 'record|records' when left out
       usesTip          words for an InfoTip after the Used by header
       order            false when the list's order means nothing: no Move up, Move down
       fixed            true for a table of settings: rows are changed and put back to their default (row.def), never added, moved or retired
       now()            the time as an ISO string; left out, the device's clock */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.listEditor) return;
  var VERSION = '1.1.0', KNOWN = { duplicate: 1, gone: 1, last: 1, locked: 1, empty: 1 };

  /* ---- the file: pure functions, the same on every page ---- */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function same(a, b) { return norm(a).toLowerCase() === norm(b).toLowerCase(); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function fail(code, words) { var e = new Error(words); e.code = code; return e; }
  function q(s) { return '\u201c' + s + '\u201d'; }
  function slug(name, rows) {
    var b = norm(name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item', k = b, n = 2;
    while (rows.some(function (r) { return r.id === k; })) k = b + '-' + n++;
    return k;
  }
  function byId(file, id) { return file.rows.filter(function (r) { return r.id === id; })[0] || null; }
  function seed(list) {
    var rows = [];
    (list || []).forEach(function (x) {
      var r = x && typeof x === 'object' ? copy(x) : { name: String(x) };
      r.name = norm(r.name); r.id = r.id == null || r.id === '' ? slug(r.name, rows) : String(r.id); rows.push(r);
    });
    return { v: 1, rows: rows, log: [] };
  }
  function find(file, value) {
    var v = norm(value), r, seen = {}, named;
    if (!file || !file.rows || !v) return null;
    named = file.rows.filter(function (x) { return same(x.name, v); });
    r = byId(file, v) || named.filter(function (x) { return !x.retired; })[0] || named[0] ||
      file.rows.filter(function (x) { return (x.aka || []).some(function (a) { return same(a, v); }); })[0] || null;
    while (r && r.into && !seen[r.id]) { seen[r.id] = 1; r = byId(file, r.into) || r; }
    return r;
  }
  function label(file, value) { var r = find(file, value); return r ? r.name : norm(value); }
  function live(file) { return file.rows.filter(function (r) { return !r.retired; }); }
  function choices(file, held) {
    var out = live(file || { rows: [] }), k = held == null || held === '' ? null : find(file, held);
    return k && out.indexOf(k) < 0 ? out.concat([k]) : out;
  }
  /* a name another row has, or had: records that stored it would move to the new row */
  function taken(file, name, id) {
    var t = file.rows.filter(function (r) { return r.id !== id && same(r.name, name); })[0];
    if (t) return q(t.name) + ' is in the list already' + (t.into ? ', merged into ' + q(label(file, t.into)) : t.retired ? ', retired. Show the retired ones and put it back instead' : '') + '.';
    t = file.rows.filter(function (r) { return r.id !== id && (r.aka || []).some(function (a) { return same(a, name); }); })[0];
    return t ? q(norm(name)) + ' is an earlier name of ' + q(t.name) + ', and older records may still use it. Choose another name.' : '';
  }
  function apply(file, ev) {
    var f = copy(file || { v: 1, rows: [], log: [] }), r = ev.id == null ? null : byId(f, ev.id), was = {}, now = {}, name, t, list, i, j;
    f.log = f.log || [];
    if (ev.type !== 'add' && !r) throw fail('gone', 'This one is no longer in the list. Close this and look at the list again.');
    if ((ev.type === 'add' || ev.type === 'edit') && (ev.type === 'add' || 'name' in (ev.values || {}))) {
      name = norm((ev.values || {}).name); if (!name) throw fail('empty', 'Type a name first.');
      t = taken(f, name, r && r.id); if (t) throw fail('duplicate', t);
    }
    if (ev.type === 'add') {
      r = { id: ev.newId && !byId(f, String(ev.newId)) ? String(ev.newId) : slug(name, f.rows) };
      Object.keys(ev.values).forEach(function (k) { if (k !== 'id') r[k] = k === 'name' ? name : ev.values[k]; });
      f.rows.push(r); now = copy(r); delete now.id;
    } else if (ev.type === 'edit') {
      Object.keys(ev.values || {}).forEach(function (k) {
        var v = k === 'name' ? name : ev.values[k]; if (r[k] === v || k === 'id') return;
        was[k] = r[k] == null ? '' : r[k]; now[k] = v;
        if (k === 'name') r.aka = (r.aka || []).filter(function (a) { return !same(a, v) && !same(a, r.name); }).concat(same(r.name, v) ? [] : [r.name]);
        r[k] = v;
      });
      if (!Object.keys(now).length) return f;
    } else if (ev.type === 'default') {
      Object.keys(r.def || {}).forEach(function (k) { if (r[k] !== r.def[k]) { was[k] = r[k] == null ? '' : r[k]; now[k] = r.def[k]; r[k] = r.def[k]; } });
      if (!Object.keys(now).length) return f;
    } else if (ev.type === 'retire' || ev.type === 'merge') {
      if (r.locked) throw fail('locked', typeof r.locked === 'string' ? r.locked : 'SongNodes needs this one, so it stays in the list. Its name can be changed.');
      if (r.retired) throw fail('gone', 'This one is retired already.');
      if (live(f).length < 2) throw fail('last', 'This is the last one in use. Add another before this one goes.');
      if (ev.type === 'merge') {
        t = byId(f, ev.into); if (!t || t.retired || t === r) throw fail('gone', 'Choose one that is in use to merge into.');
        r.into = t.id; now = { into: t.name };
      }
      r.retired = true;
    } else if (ev.type === 'restore') {
      if (!r.retired) return f;
      if (r.into) was = { into: label(f, r.into) };
      delete r.retired; delete r.into;
    } else if (ev.type === 'move') {
      list = live(f); i = list.indexOf(r); t = list[i + (ev.dir < 0 ? -1 : 1)]; if (i < 0 || !t) return f;
      was = { place: i + 1 }; now = { place: list.indexOf(t) + 1 };
      i = f.rows.indexOf(r); j = f.rows.indexOf(t); f.rows.splice(i, 1); f.rows.splice(j, 0, r);
    } else throw new Error('SongNodes.listEditor: no such change: ' + ev.type);
    f.log.push({ at: ev.at, by: ev.by, type: ev.type, id: r.id, name: r.name, was: was, now: now, why: norm(ev.why) });
    return f;
  }

  /* ---- the owner page ---- */
  var esc = S.esc, uid = 0;
  function icon(n) { try { return S.icon(n, { size: 16 }); } catch (e) { return ''; } }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function when(iso) { var d = iso ? new Date(iso) : null; return d && !isNaN(d) ? S.format.dateTime(d) : ''; }
  var DID = { add: 'Added', edit: 'Changed', retire: 'Retired', restore: 'Put back', merge: 'Merged', move: 'Moved', 'default': 'Put back to the default' };

  function mount(host, o) {
    o = o || {};
    var file = o.file || seed([]), noun = o.noun || 'item', nouns = o.nouns || noun + 's', fields = o.fields || [], showOld = false, me = ++uid, busy = false;
    var can = o.canEdit !== false, AN = /^[aeiou]/i.test(noun) ? 'an ' : 'a ', units = String(o.unit || 'record|records').split('|');
    var NAME = { key: 'name', label: 'Name', required: true };
    host.classList.add('sn-list-editor');
    if (S.infoTips) S.infoTips(); if (S.suggestionTips) S.suggestionTips(); if (S.rowMenus) S.rowMenus();
    function person() { try { return norm(o.person ? o.person() : ''); } catch (e) { return ''; } }
    function count(n) { return S.format.count(n) + ' ' + (n === 1 ? units[0] : units[1] || units[0]); }
    function send(ev) {
      ev.by = person(); ev.at = o.now ? o.now() : new Date().toISOString();
      return new Promise(function (ok) { ok(o.onSave(ev)); }).then(function (f) { if (!f || !f.rows) throw new Error('not saved'); file = f; draw(); return f; });
    }
    function words(e) { return e && KNOWN[e.code] ? e.message : 'This could not be saved. Nothing was changed and what you typed is kept. Try again.'; }
    function field(k) { return fields.filter(function (x) { return x.key === k; })[0]; }
    function plain(x, v) {   /* a field's value in words; '' when it is not set */
      var p;
      if (x.type === 'check') return v ? 'Yes' : 'No';
      if (v == null || v === '') return '';
      if (x.type === 'select') { p = (x.options || []).filter(function (y) { return String(y[0]) === String(v); })[0]; return String(p ? p[1] : v); }
      return (x.type === 'number' ? S.format.count(Number(v)) : String(v)) + (x.unit ? (x.unit === '%' ? '' : ' ') + x.unit : '');
    }
    function last(row) { var l = (file.log || []).filter(function (x) { return x.id === row.id; }); return l[l.length - 1]; }
    function reasonOff(row, n) { return row.locked ? (typeof row.locked === 'string' ? row.locked : 'SongNodes needs this one.') : row.retired ? 'It is retired. Put it back first.' : n < 2 ? 'It is the last one in use.' : ''; }

    /* Move up and Move down are the row's own controls, not row actions (RAC-051); the rest come from SongNodes.rowActions (RAC-050) */
    function mover(row, i, n) {
      if (o.fixed || o.order === false || row.retired) return o.fixed || o.order === false ? '' : '<span class="sn-list-editor__move" aria-hidden="true"></span>';
      function b(act, ic, name, off) {
        return '<button type="button" class="sn-btn sn-btn--quiet sn-btn--sm sn-btn--icon" data-le="' + act + '" aria-label="' + esc(name + ': ' + row.name + (off ? ' (' + off + ')' : '')) + '"' + (off ? ' aria-disabled="true"' : '') + '>' + icon(ic) + '</button>';
      }
      return '<span class="sn-list-editor__move">' + b('up', 'arrow-up', 'Move up', i === 0 && 'first already') + b('down', 'arrow-down', 'Move down', i === n - 1 && 'last already') + '</span>';
    }
    function acts(row, i, n) {
      var pre = 'le' + me + '-' + i, list, off, def;
      if (o.fixed) {
        def = row.def && Object.keys(row.def).every(function (k) { return row[k] === row.def[k]; });
        list = [{ id: 'le:edit', name: 'Change', icon: 'pencil', tip: 'Change the value, or see who changed it before.' }];
        if (row.def) list.push({ id: 'le:default', name: 'Put back the default', icon: 'rotate-ccw', tip: def ? 'Not available: it has its default already.' : 'Put back the value it started with.', state: def ? 'unavailable' : '' });
        return S.rowActions(list, { row: row.name, id: pre });
      }
      off = reasonOff(row, n);
      list = [row.retired ? { id: 'le:restore', name: 'Put back', icon: 'archive-restore', tip: 'Offer ' + q(row.name) + ' in the list again.' }
        : { id: 'le:edit', name: 'Change', icon: 'pencil', tip: 'Change the name or details, or see who changed it before.' },
        { id: 'le:merge', name: 'Merge into another\u2026', icon: 'git-merge', menu: true, reason: off },
        { id: 'le:retire', name: 'Retire\u2026', icon: 'archive', menu: true, reason: off }];
      return S.rowActions(list, { row: row.name, id: pre });
    }
    function draw(f) {
      if (f) file = f;
      var a = document.activeElement, keep = a && host.contains(a) && a.closest('tr[data-id]') ? [a.closest('tr[data-id]').getAttribute('data-id'), a.getAttribute('data-le') || a.getAttribute('data-act') || (a.classList.contains('sn-ract-kebab') ? 'kebab' : '')] : null;
      var on = live(file), old = file.rows.filter(function (r) { return r.retired; }), rows = on.concat(showOld ? old : []), who = person(), edit = can && !!who;
      var bar = (can && !o.fixed ? '<button type="button" class="sn-btn sn-btn--primary" data-le="add"' + (who ? '' : ' disabled') + '>' + icon('plus') + '<span>Add ' + AN + esc(noun) + '\u2026</span></button>' : '') +
        (old.length ? '<button type="button" class="sn-btn" data-le="old" aria-pressed="' + showOld + '">' + (showOld ? 'Hide' : 'Show') + ' retired (' + old.length + ')</button>' : '') +
        (can && !who ? '<p class="sn-list-editor__note">Sign in to change the list.</p>' : '');
      var usesHead = o.uses ? '<th scope="col" data-p="3"' + (o.usesTip ? ' data-label="Used by"' : '') + '>Used by' + (o.usesTip ? S.infoTip({ id: 'le' + me + '-uses', about: 'About used by', text: o.usesTip }) : '') + '</th>' : '';
      var table = '<div class="sn-tablebox sn-data-table__box"><table class="sn-table sn-table--fit sn-list-editor__table"><caption class="sn-sr">' + esc(cap(nouns)) + '</caption><thead><tr>' +
        '<th scope="col">' + (o.fixed ? 'Setting' : 'Name') + '</th>' +
        fields.map(function (x) { return '<th scope="col" data-p="' + (parseInt(x.p, 10) >= 1 ? parseInt(x.p, 10) : 2) + '"' + (x.type === 'number' ? ' class="num"' : '') + '>' + esc(x.label) + '</th>'; }).join('') + usesHead +
        '<th scope="col" data-p="4">Last change</th>' + (edit ? '<th scope="col" class="sn-data-table__actions"><span class="sn-sr">Actions</span></th>' : '') + '</tr></thead><tbody>' +
        rows.map(function (r, i) {
          var l = last(r), u = o.uses ? o.uses(r) : null;
          return '<tr data-id="' + esc(r.id) + '"' + (r.retired ? ' class="sn-list-editor__old"' : '') + '><th scope="row">' + esc(r.name) +
            (r.into ? ' <span class="sn-tag sn-list-editor__tag">Merged into ' + esc(label(file, r.into)) + '</span>' : r.retired ? ' <span class="sn-tag sn-list-editor__tag">Retired</span>' : '') + '</th>' +
            fields.map(function (x) { var v = plain(x, r[x.key]); return '<td' + (x.type === 'number' ? ' class="num"' : '') + '>' + (v ? esc(v) : '<span class="sn-list-editor__none">Not set</span>') + '</td>'; }).join('') +
            (o.uses ? '<td>' + esc(typeof u === 'number' ? count(u) : u == null ? '' : u) + '</td>' : '') +
            '<td>' + (l ? esc(when(l.at)) + (l.by ? ' \u00b7 ' + esc(l.by) : '') : '<span class="sn-list-editor__none">As first set up</span>') + '</td>' +
            (edit ? '<td class="sn-data-table__actions"><div class="sn-list-editor__acts">' + mover(r, i, on.length) + acts(r, i, on.length) + '</div></td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>';
      var empty = '<div class="sn-empty-state sn-empty-state--compact"><div class="sn-empty-state__icon">' + icon('list') + '</div><h3 class="sn-empty-state__title">No ' + esc(nouns) + ' yet</h3>' +
        (can ? '<p class="sn-empty-state__text">Add the first one. The other pages offer it once it is saved.</p>' : '') + '</div>';
      host.innerHTML = (bar ? '<div class="sn-list-editor__bar">' + bar + '</div>' : '') + '<div class="sn-list-editor__msg" role="alert"></div>' +
        '<div class="sn-data-table">' + (rows.length ? table : empty) + '</div>';
      if (keep) back(keep[0], keep[1]);
    }
    function failed(t) { var m = host.querySelector('.sn-list-editor__msg'); if (m) m.innerHTML = t ? '<p class="sn-inline-message" data-status="bad">' + esc(t) + '</p>' : ''; }
    /* focus goes back to the same control of the same row, else the row's first live control, else the bar (INP-508) */
    function back(id, act) {
      var tr = id ? [].filter.call(host.querySelectorAll('tr[data-id]'), function (r) { return r.getAttribute('data-id') === id; })[0] : null;
      var live1 = ':not([aria-disabled="true"]):not([disabled])', b = null;
      if (tr && act) b = act === 'kebab' ? tr.querySelector('.sn-ract-kebab') : tr.querySelector('[data-le="' + act + '"]' + live1 + ', [data-act="' + act + '"]' + live1);
      if (!b && tr) b = tr.querySelector('.sn-list-editor__acts button' + live1);
      if (!b && !tr && act) b = host.querySelector('.sn-list-editor__bar [data-le="' + act + '"]' + live1);
      b = b || host.querySelector('.sn-list-editor__bar button' + live1) || host.querySelector('.sn-list-editor__acts button' + live1);
      if (b) b.focus();
    }

    /* one dialog for every change: its fields, the reason, the history; what was typed stays when the save fails (INP-503 to INP-509) */
    function form(p) {
      var hid = 'le-d' + (++uid), d = document.createElement('dialog'), sending = false, rowId = p.row && p.row.id, done = false;
      d.className = 'sn-dialog ' + (p.small ? 'sn-dialog--s' : 'sn-dialog--m') + ' sn-list-editor__dialog'; d.setAttribute('aria-labelledby', hid + '-t');
      d.innerHTML = '<div class="sn-dialog__head"><div class="sn-dialog__title"><h2 class="sn-title title-s" id="' + hid + '-t">' + (p.lead ? '<span class="sn-lead">' + esc(p.lead) + ':</span> ' : '') + esc(p.title) + '</h2>' +
        (p.sub ? '<p class="sn-dialog__sub">' + esc(p.sub) + '</p>' : '') + '</div><button type="button" class="sn-btn sn-btn--icon sn-btn--quiet" data-x aria-label="Close">' + icon('x') + '</button></div>' +
        '<form class="sn-dialog__body sn-list-editor__form" id="' + hid + '-f" novalidate>' + (p.lede ? '<p class="sn-list-editor__lede" id="' + hid + '-l">' + esc(p.lede) + '</p>' : '') +
        '<div class="sn-list-editor__msg" role="alert"></div><div class="sn-list-editor__fields">' + (p.inputs || '') +
        '<div class="sn-field sn-list-editor__wide"><label class="sn-field__label" for="' + hid + '-y">' + (p.needWhy ? 'Why' : 'Why (optional)') + '</label><textarea class="sn-textarea" id="' + hid + '-y" name="why" rows="2"' + (p.needWhy ? ' required aria-required="true"' : '') + '></textarea></div></div>' +
        (p.after || '') + '</form>' +
        '<div class="sn-dialog__foot"><span class="sn-list-editor__who">Saved for everyone, dated, as ' + esc(person()) + '</span><button type="button" class="sn-btn" data-x>Cancel</button><button type="submit" class="sn-btn sn-btn--primary" form="' + hid + '-f" data-go>' + esc(p.go) + '</button></div>';
      if (p.lede) d.setAttribute('aria-describedby', hid + '-l');
      document.body.appendChild(d);
      var f = d.querySelector('form'), go = d.querySelector('[data-go]'), msg = d.querySelector('.sn-list-editor__msg');
      function close() { if (done) return; done = true; if (d.open) d.close(); }
      d.addEventListener('close', function () { done = true; if (d.parentNode) d.parentNode.removeChild(d); back(rowId, p.act); });
      [].forEach.call(d.querySelectorAll('[data-x]'), function (b) { b.addEventListener('click', close); });
      function nameOf(x) { var l = f.querySelector('label[for="' + x.id + '"]'); return l ? norm(l.textContent) : x.name; }
      function clear() {
        [].forEach.call(f.querySelectorAll('.sn-field__error'), function (e) { e.parentNode.removeChild(e); });
        [].forEach.call(f.elements, function (y) { if (y.hasAttribute('aria-invalid')) { y.removeAttribute('aria-invalid'); y.setAttribute('aria-describedby', (y.getAttribute('aria-describedby') || '').replace(/\s*\S+-err$/, '')); if (!y.getAttribute('aria-describedby')) y.removeAttribute('aria-describedby'); } });
        msg.innerHTML = '';
      }
      function bad(x, t) {   /* the field's error under the field, focus on it (FBK-114) */
        var e = document.createElement('span'); e.className = 'sn-field__error'; e.id = x.id + '-err'; e.textContent = t; x.parentNode.appendChild(e);
        x.setAttribute('aria-invalid', 'true'); x.setAttribute('aria-describedby', ((x.getAttribute('aria-describedby') || '') + ' ' + e.id).trim()); x.focus();
      }
      function submit() {
        var x, ev; if (sending) return;
        clear();
        x = [].filter.call(f.elements, function (y) { return y.required && !norm(y.value) && !(y.validity && y.validity.badInput); })[0];
        if (x) { bad(x, x.name === 'why' ? 'Say why, so the next person knows.' : 'Fill in ' + nameOf(x).replace(/\s*\(.*\)$/, '').toLowerCase() + '.'); return; }
        x = [].filter.call(f.elements, function (y) { return y.type === 'number' && !y.validity.valid; })[0];
        if (x) { bad(x, nameOf(x) + (x.validity.badInput ? ' needs a number.' : x.min !== '' && x.max !== '' ? ' must be from ' + x.min + ' to ' + x.max + '.' : x.min !== '' ? ' must be ' + x.min + ' or more.' : ' must be ' + x.max + ' or less.')); return; }
        ev = p.event(f); ev.why = norm(f.elements.why.value); if (ev.same) { close(); return; } delete ev.same;
        sending = true; go.setAttribute('aria-busy', 'true'); go.setAttribute('aria-disabled', 'true'); go.textContent = 'Saving\u2026';
        send(ev).then(function (nf) {
          if (ev.type === 'add') rowId = nf.rows[nf.rows.length - 1].id;
          close(); S.toast(p.said(ev));
        }, function (e) {
          sending = false; go.removeAttribute('aria-busy'); go.removeAttribute('aria-disabled'); go.textContent = p.go;
          if (done) { failed(words(e)); return; }
          if (e && e.code === 'duplicate' && f.elements.name) bad(f.elements.name, words(e));
          else msg.innerHTML = '<p class="sn-inline-message" data-status="bad">' + esc(words(e)) + '</p>';
        });
      }
      f.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
      d.showModal();
      var first = f.querySelector('input, select, textarea'); if (first) first.focus();
    }
    function input(x, row) {
      var id = 'le-f' + (++uid), v = row && row[x.key] != null ? row[x.key] : '', req = x.required ? ' required aria-required="true"' : '', at = 'id="' + id + '" name="' + esc(x.key) + '"', h;
      var tip = x.tip ? S.infoTip({ id: id + '-t', about: 'About ' + x.label.toLowerCase(), text: x.tip }) : '', by = x.tip ? ' aria-describedby="' + id + '-t"' : '';
      if (x.type === 'select') h = '<select class="sn-select" ' + at + req + by + '>' + (x.required && v !== '' ? '' : '<option value="">' + (x.required ? 'Choose\u2026' : 'Not set') + '</option>') + (x.options || []).map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(v) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>';
      else if (x.type === 'check') h = '<select class="sn-select" ' + at + by + '><option value="">No</option><option value="1"' + (v ? ' selected' : '') + '>Yes</option></select>';
      else h = '<input class="sn-input' + (x.type === 'number' ? ' sn-input--data' : '') + '" ' + at + ' type="' + (x.type === 'number' ? 'number" step="any" inputmode="decimal' : 'text') + '" autocomplete="off" value="' + esc(v) + '"' + (x.min != null ? ' min="' + x.min + '"' : '') + (x.max != null ? ' max="' + x.max + '"' : '') + req + by + '>';
      return '<div class="sn-field' + (x.key === 'name' ? ' sn-list-editor__wide' : '') + '"><div class="sn-field__head"><label class="sn-field__label" for="' + id + '">' + esc(x.label + (x.unit ? ' (' + x.unit + ')' : '')) + '</label>' + tip + '</div>' + h + '</div>';
    }
    /* what the dialog changes: every field for a new row, only the changed ones otherwise */
    function read(f, row) {
      var v = {};
      (o.fixed ? [] : [NAME]).concat(fields).forEach(function (x) {
        var e = f.elements[x.key], n = x.type === 'check' ? e.value === '1' : x.type === 'number' ? (e.value === '' ? '' : Number(e.value)) : norm(e.value), w = row && row[x.key];
        if (x.type === 'select') { n = (x.options || []).filter(function (p) { return String(p[0]) === e.value; })[0]; n = n ? n[0] : ''; }
        if (w == null) w = x.type === 'check' ? false : '';
        if (!row || w !== n) v[x.key] = n;
      });
      return v;
    }
    function history(row) {
      var l = (file.log || []).filter(function (x) { return x.id === row.id; }).reverse();
      function part(k, v) { var x = field(k); return (x ? plain(x, v) : norm(v)) || 'not set'; }
      return '<h3 class="sn-title title-s sn-list-editor__hh">History</h3>' + (l.length ? '<ol class="sn-list-editor__history">' + l.map(function (x) {
        var d = x.type === 'add' ? '' : Object.keys(x.now || {}).map(function (k) { var y = field(k); return (k === 'into' ? 'into' : k === 'place' ? 'place' : y ? y.label.toLowerCase() : k) + (x.was && k in x.was ? ' ' + part(k, x.was[k]) + ' to ' : ' ') + part(k, x.now[k]); }).join('; ');
        return '<li>' + icon('history') + '<div><b>' + esc(DID[x.type] || x.type) + '</b> \u00b7 ' + esc(when(x.at)) + (x.by ? ' \u00b7 ' + esc(x.by) : '') + (d ? '<br>' + esc(cap(d)) : '') + (x.why ? '<br>Why: ' + esc(x.why) : '') + '</div></li>';
      }).join('') + '</ol>' : '<p class="sn-list-editor__none">No change since it was first set up.</p>');
    }
    /* who uses the row, in words: "The 23 tracks with “Bassline”" */
    function users(row) {
      var u = o.uses ? o.uses(row) : null, plural = units[1] || units[0];
      if (typeof u === 'number') return 'The ' + count(u) + ' with ' + q(row.name) + (u === 1 ? ' keeps' : ' keep');
      return cap(plural) + ' with ' + q(row.name) + (u == null || u === '' ? '' : ' (' + u + ')') + ' keep';
    }
    var run = {
      add: function () {
        form({ act: 'add', title: 'Add ' + AN + noun, go: 'Add ' + noun, inputs: [NAME].concat(fields).map(function (x) { return input(x); }).join(''),
          event: function (f) { return { type: 'add', values: read(f) }; }, said: function (e) { return 'Added ' + q(norm(e.values.name)); } });
      },
      edit: function (r) {
        form({ act: 'le:edit', row: r, lead: 'Change', title: r.name, go: 'Save changes', needWhy: true, inputs: (o.fixed ? [] : [NAME]).concat(fields).map(function (x) { return input(x, r); }).join(''),
          sub: o.fixed ? '' : 'Records already saved follow a new name by themselves.', after: history(r),
          event: function (f) { var v = read(f, r); return { type: 'edit', id: r.id, values: v, same: !Object.keys(v).length }; }, said: function (e) { return 'Saved ' + q(norm(e.values.name || r.name)); } });
      },
      retire: function (r) {
        form({ act: 'kebab', row: r, small: true, lead: 'Retire', title: q(r.name), go: 'Retire', needWhy: true, lede: 'It is no longer offered for new ' + (units[1] || units[0]) + '. ' + users(r) + ' it, and it can be put back.',
          event: function () { return { type: 'retire', id: r.id }; }, said: function () { return 'Retired ' + q(r.name); } });
      },
      merge: function (r) {
        var id = 'le-m' + (++uid);
        form({ act: 'kebab', row: r, small: true, lead: 'Merge', title: q(r.name), go: 'Merge', needWhy: true, lede: 'For the same ' + noun + ' entered twice. ' + users(r).replace(/ keeps?$/, '') + (/ keeps$/.test(users(r)) ? ' then counts' : ' then count') + ' as the one you choose, and nothing saved is rewritten. Put back undoes it.',
          inputs: '<div class="sn-field sn-list-editor__wide"><label class="sn-field__label" for="' + id + '">Merge into</label><select class="sn-select" id="' + id + '" name="into" required aria-required="true"><option value="">Choose\u2026</option>' + live(file).filter(function (x) { return x.id !== r.id; }).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>',
          event: function (f) { return { type: 'merge', id: r.id, into: f.elements.into.value }; }, said: function (e) { return 'Merged ' + q(r.name) + ' into ' + q(label(file, e.into)); } });
      }
    };
    /* a move, Put back and the default need no dialog: one press, saved and said; the opposite press undoes it (INP-506) */
    function quick(ev, row, act, said) {
      if (busy) return; busy = true; failed('');
      send(ev).then(function (f) { busy = false; back(row.id, act); said(f); }, function (e) { busy = false; failed(words(e)); back(row.id, act); });
    }
    function closeMenu(item) {
      var panel = item.closest('.sn-ract-panel'), kb = panel && host.querySelector('.sn-ract-kebab[aria-controls="' + panel.id + '"]');
      if (panel) panel.hidden = true; if (kb) { kb.setAttribute('aria-expanded', 'false'); kb.focus(); }
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-le], .sn-ract-zone [data-act]'), act, tr, row;
      if (!b || !host.contains(b)) return;
      act = b.getAttribute('data-le') || b.getAttribute('data-act'); tr = b.closest('tr[data-id]'); row = tr ? byId(file, tr.getAttribute('data-id')) : null;
      if (b.getAttribute('role') === 'menuitem') { e.stopPropagation(); if (b.getAttribute('aria-disabled') === 'true') return; closeMenu(b); }
      if (b.getAttribute('aria-disabled') === 'true' || b.disabled) return;
      if (act === 'old') { showOld = !showOld; draw(); back(null, 'old'); return; }
      if (!can || !person()) { draw(); return; }
      act = act.replace(/^le:/, '');
      if (act === 'add') run.add();
      else if (!row) return;
      else if (act === 'up' || act === 'down') quick({ type: 'move', id: row.id, dir: act === 'up' ? -1 : 1 }, row, act, function (f) { var l = live(f); S.say(row.name + ' moved to ' + (l.indexOf(byId(f, row.id)) + 1) + ' of ' + l.length); });
      else if (act === 'restore') quick({ type: 'restore', id: row.id }, row, 'le:edit', function () { S.toast('Put back ' + q(row.name)); });
      else if (act === 'default') quick({ type: 'default', id: row.id }, row, 'le:default', function () { S.toast(q(row.name) + ' has its default again'); });
      else if (run[act]) run[act](row);
    });
    draw();
    return { draw: draw, file: function () { return file; }, el: host };
  }

  S.listEditor = { version: VERSION, seed: seed, choices: choices, find: find, label: label, apply: apply, mount: mount };
})();

/* SongNodes 2.4.0 (19 Dec 2026), ported from Bean Alliance InfoTip v1.6 (ITP-092): SongNodes.tipHold keeps an open InfoTip whole when its
   button sits in a box that cuts or scrolls what it holds, such as a DataTable's scrolling box (FBK-232). There an InfoTip's tooltip or
   panel would be cut off, or would give the box a scroll bar of its own. At 768px and wider the tip is then held by the window instead
   (data-held, placed by --sn-tip-x and --sn-tip-y): under its button, between the box's left and right edges, over the box's lower edge
   when it must be, above the button when the window has no room below, and it moves with its button as the page or the box scrolls.
   CardFlag and icon-action tips are held by the window already (SUG-026); a tip in a Dialog or SideSheet stays in that box (FBK-089);
   under 768px every tip sits at the foot of the screen (FBK-162). No network, no storage. SongNodes.tipHold.place(tip) places one now.
   2.6.0 (20 Dec 2026), ported from Bean Alliance InfoTip v1.7 (ITP-093): SongNodes.tipHold 1.1.0 also keeps a short tip between the left and
   right edges of its Card or page column (.sn-page__cols) when that box cuts nothing, and never lets a tip make its table wider (FBK-233):
   a tip that would run past them is held by the window the same way. A tip wider than its box stays inside the screen. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.tipHold || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  var TIP = '.sn-infotip > .sn-infotip__tip, .sn-infotip > .sn-infotip__panel', EDGE = 8, GAP = 4;
  var FRAME = '.sn-card, .sn-page__cols > *', MODAL = 'dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]';   /* 1.1.0 (FBK-233) */
  function phone() { return !!(window.matchMedia && window.matchMedia('(max-width: 767.98px)').matches); }
  function ours(t) { return t && t.matches && t.matches(TIP) && !t.matches('.sn-cflag__tip, .sn-infotip__tip--static, .sn-infotip__panel--static'); }
  function free(t) { if (!t.hasAttribute('data-held')) return; t.removeAttribute('data-held'); ['--sn-tip-x', '--sn-tip-y', '--sn-tip-w'].forEach(function (k) { t.style.removeProperty(k); }); if (!t.getAttribute('style')) t.removeAttribute('style'); }
  /* the nearest box above the InfoTip that cuts or scrolls its content; none when a Dialog or SideSheet comes first */
  function boxOf(w) {
    for (var a = w.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      if (a.matches('dialog, .sn-dialog, .sn-side-sheet, [role="dialog"]')) return null;
      var s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') return a;
    }
    return null;
  }
  /* 1.1.0 (FBK-233): the Card or page column around the InfoTip; none inside a Dialog or SideSheet, which keeps its own tips (FBK-089) */
  function frameOf(w) { return w.closest(MODAL) ? null : w.closest(FRAME); }
  function place(t) {
    if (!ours(t)) return false;
    var w = t.parentElement, btn = w.querySelector(':scope > .sn-infotip__btn'), held = t.hasAttribute('data-held');
    if (t.hidden || phone() || !btn) { free(t); return false; }
    var box = boxOf(w), card = frameOf(w), tb = w.closest('table'); if (!box && !card) { free(t); return false; }
    var L = EDGE, R = window.innerWidth - EDGE, T = -1e6, D = 1e6, b, r, k;
    if (card) { k = card.getBoundingClientRect(); L = Math.max(L, k.left + card.clientLeft); R = Math.min(R, k.left + card.clientLeft + card.clientWidth); }
    if (box) { b = box.getBoundingClientRect(); L = Math.max(L, b.left + box.clientLeft); R = Math.min(R, b.left + box.clientLeft + box.clientWidth); T = b.top + box.clientTop; D = T + box.clientHeight; }
    if (!held) {
      r = t.getBoundingClientRect(); k = tb && tb.getBoundingClientRect();
      if (r.left >= L - 0.5 && r.right <= R + 0.5 && r.top >= T - 0.5 && r.bottom <= D + 0.5 && (!k || (r.left >= k.left - 1 && r.right <= k.right + 1))) return false;
    }
    if (!held) { r = t.getBoundingClientRect(); t.style.setProperty('--sn-tip-w', Math.ceil(r.width) + 'px'); }
    t.style.setProperty('--sn-tip-x', '0px'); t.style.setProperty('--sn-tip-y', '0px'); t.setAttribute('data-held', '');
    r = t.getBoundingClientRect();
    var g = btn.getBoundingClientRect(), wd = r.width, x, y;
    if (wd > R - L) { L = EDGE; R = window.innerWidth - EDGE; }
    x = Math.max(L, Math.min(g.left, R - wd));
    y = g.bottom + GAP + r.height > window.innerHeight - EDGE && g.top - GAP - r.height >= EDGE ? g.top - GAP - r.height : g.bottom + GAP;
    /* relative to where it is drawn at 0,0, so a transformed parent's own corner is allowed for */
    t.style.setProperty('--sn-tip-x', (x - r.left) + 'px'); t.style.setProperty('--sn-tip-y', (y - r.top) + 'px');
    return true;
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('.sn-infotip > [data-held]'), function (t) { place(t); }); }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { var t = m.target; if (!ours(t)) return; if (t.hidden) free(t); else place(t); });
  }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  window.addEventListener('scroll', function (e) { var n = e.target; if (n && n.nodeType === 1 && n.closest && n.closest('[data-held]')) return; all(); }, true);
  window.addEventListener('resize', function () {
    Array.prototype.forEach.call(document.querySelectorAll('.sn-infotip > [data-held]'), function (t) { free(t); if (!t.hidden) place(t); });
  });
  S.tipHold = { version: '1.1.0', place: place };
})();

/* SongNodes 2.5.0 (20 Dec 2026), ported from Bean Alliance LS_FIT 1.2.0 (FLD-030, FLD-031): SongNodes.selectFull shows a SelectField's
   chosen option in full when the select is narrower than it, such as a long crate or playlist name in a SelectField on a phone or in
   sn-select-field__narrow (INP-519, INP-520). The select keeps its place and width; the option's full words stand on a
   span.sn-select-field__full line right after it, aria-hidden because a screen reader reads them from the select. The line comes and
   goes as the choice, the width, the text size and the fonts change; the inline toolbar variant (sn-select-field--inline) sizes to its
   options and is left alone. No network, no storage. SongNodes.selectFull.measure() measures every select again now: call it after a
   script sets a select's value with nothing else changing on the page. */
(function () {
  'use strict';
  var S = window.SongNodes; if (!S || S.selectFull || typeof document === 'undefined') return;
  var SEL = '.sn-select-field:not(.sn-select-field--inline) > select.sn-select:not([multiple])', LINE = 'sn-select-field__full';
  var pen = null, pending = 0, mo = null;
  function shown(e) { return !!(e.offsetParent || e.getClientRects().length); }
  function line(s) { var n = s.nextElementSibling; return n && n.classList.contains(LINE) ? n : null; }
  /* the chosen option's text when the select cannot show all of it, else '' */
  function cut(s) {
    var o = s.options[s.selectedIndex]; if (!o || s.size > 1 || !shown(s)) return '';
    var c = getComputedStyle(s), text = (o.text || '').replace(/\s+/g, ' ').trim(); if (!text) return '';
    pen = pen || document.createElement('canvas').getContext('2d'); if (!pen) return '';
    pen.font = c.fontStyle + ' ' + c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily;
    var room = s.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    return pen.measureText(text).width > room + 1 ? text : '';
  }
  function measure() {
    pending = 0;
    Array.prototype.map.call(document.querySelectorAll(SEL), function (s) { return [s, cut(s)]; }).forEach(function (x) {
      var s = x[0], t = x[1], n = line(s);
      if (!t) { if (n && shown(s)) n.remove(); return; }
      if (!n) { n = document.createElement('span'); n.className = LINE; n.setAttribute('aria-hidden', 'true'); s.after(n); }
      if (n.textContent !== t) n.textContent = t;
    });
    if (mo) mo.takeRecords();
  }
  function soon() { if (!pending) pending = (window.requestAnimationFrame || setTimeout)(measure); }
  window.addEventListener('resize', soon);
  ['input', 'change', 'reset'].forEach(function (k) { document.addEventListener(k, soon, true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var m = ms[i], t = m.target;
        if (m.type === 'attributes' ? (t === document.documentElement || t === document.body || t.closest('.sn-select-field') || (t.querySelector && t.querySelector(SEL))) : (t.closest && t.closest('.sn-select-field'))) { soon(); return; }
        for (var j = 0; j < m.addedNodes.length; j++) { var a = m.addedNodes[j]; if (a.nodeType === 1 && (a.matches(SEL) || (a.querySelector && a.querySelector(SEL)))) { soon(); return; } } }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-text-size', 'data-theme', 'class', 'hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soon); else soon();
  S.selectFull = { version: '1.0.0', measure: measure };
})();

(function () {
  'use strict';
  var SN = window.SongNodes = window.SongNodes || {};
  var HIST = 'sn-spatial-hist';
  var TABS = 'sn-spatial-tabs';
  var EASE = 'cubic-bezier(0.2, 0, 0, 1)';

  function motionOff() {
    var m = document.documentElement.getAttribute('data-motion');
    if (m === 'full') return false;
    if (m === 'reduce') return true;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }
  function ms(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name);
    var n = parseFloat(v);
    return isFinite(n) ? n : fallback;
  }
  function scale() {
    var n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale-popover'));
    return isFinite(n) && n > 0 ? n : 0.96;
  }
  function behavior() {
    var v = (getComputedStyle(document.documentElement).getPropertyValue('--scroll-restore-behavior') || '').trim();
    return v || 'auto';
  }
  function labelOf(el) {
    if (!el) return '';
    var named = el.id || el.getAttribute('aria-label') || '';
    if (named) return named;
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function graphSurface(el) {
    if (!el || !el.closest) return false;
    if (el.closest('.sn-side-sheet, .sn-dialog, .sn-detail, [data-spatial-layer]')) return false;
    return !!el.closest('.sn-graph, .sn-page-graph, canvas');
  }
  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function write(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function histKey() {
    var s = history.state;
    if (s && (s.key || s.snKey)) return String(s.key || s.snKey);
    return location.pathname + location.search + location.hash;
  }
  function play(layer, frames, dur) {
    if (!layer.animate || dur <= 0) {
      layer.style.opacity = '';
      layer.style.transform = '';
      return Promise.resolve();
    }
    var anim = layer.animate(frames, { duration: dur, easing: EASE, fill: 'both' });
    var done = anim.finished ? anim.finished.catch(function () {}) : Promise.resolve();
    return done.then(function () {
      try { anim.cancel(); } catch (e) {}
      layer.style.opacity = '';
      layer.style.transform = '';
    });
  }
  function place(layer, anchor) {
    if (!layer || !anchor || graphSurface(layer)) return layer;
    var lr = layer.getBoundingClientRect();
    var ar = anchor.getBoundingClientRect();
    var x = ar.left + ar.width / 2 - lr.left;
    var y = ar.top + ar.height / 2 - lr.top;
    layer.style.transformOrigin = Math.round(x) + 'px ' + Math.round(y) + 'px';
    layer.style.setProperty('--sn-spatial-ox', Math.round(x) + 'px');
    layer.style.setProperty('--sn-spatial-oy', Math.round(y) + 'px');
    layer.setAttribute('data-spatial-origin', labelOf(anchor));
    return layer;
  }
  function delta(layer, origin) {
    if (!origin) return { x: 0, y: 0 };
    var o = origin.getBoundingClientRect();
    var l = layer.getBoundingClientRect();
    return {
      x: (o.left + o.width / 2) - (l.left + l.width / 2),
      y: (o.top + o.height / 2) - (l.top + l.height / 2)
    };
  }
  function expand(layer, origin) {
    if (!layer || graphSurface(layer) || graphSurface(origin)) return Promise.resolve(false);
    layer.removeAttribute('hidden');
    layer.setAttribute('data-spatial', 'expand');
    if (origin) place(layer, origin);
    if (motionOff()) return play(layer, [{ opacity: 0 }, { opacity: 1 }], ms('--duration-fast', 120));
    var d = delta(layer, origin);
    var s = scale();
    return play(layer, [
      { opacity: 0, transform: 'translate(' + d.x + 'px, ' + d.y + 'px) scale(' + s + ')' },
      { opacity: 1, transform: 'none' }
    ], ms('--mo-expand', 240)).then(function () {
      layer.setAttribute('data-spatial', 'settle');
      return play(layer, [{ opacity: 1 }, { opacity: 1 }], ms('--mo-settle', 180));
    });
  }
  function collapse(layer, origin) {
    if (!layer || graphSurface(layer)) return Promise.resolve(false);
    layer.setAttribute('data-spatial', 'collapse');
    if (origin) place(layer, origin);
    var done = function () {
      layer.setAttribute('hidden', '');
      layer.removeAttribute('data-spatial');
    };
    if (motionOff()) return play(layer, [{ opacity: 1 }, { opacity: 0 }], ms('--duration-fast', 120)).then(done);
    var d = delta(layer, origin);
    var s = scale();
    return play(layer, [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translate(' + d.x + 'px, ' + d.y + 'px) scale(' + s + ')' }
    ], ms('--mo-collapse', 200)).then(done);
  }
  function focusBack(el) {
    if (!el || !el.focus || !document.contains(el)) return false;
    try { el.focus({ preventScroll: true }); }
    catch (e) { try { el.focus(); } catch (e2) { return false; } }
    return true;
  }
  function lock(layer) {
    var prev = document.activeElement;
    var x = window.scrollX, y = window.scrollY;
    var held = [];
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n === layer || (layer && n.contains(layer))) return;
      if (n.hasAttribute('inert')) return;
      n.setAttribute('inert', '');
      n.setAttribute('data-spatial-inert', '');
      held.push(n);
    });
    document.documentElement.setAttribute('data-spatial-lock', '');
    window.scrollTo(x, y);
    return function unlock() {
      held.forEach(function (n) {
        n.removeAttribute('inert');
        n.removeAttribute('data-spatial-inert');
      });
      if (!document.querySelector('[data-spatial-inert]')) document.documentElement.removeAttribute('data-spatial-lock');
      window.scrollTo(x, y);
      focusBack(prev);
    };
  }
  function open(layer, origin) {
    var release = lock(layer);
    layer._spatialRelease = release;
    return expand(layer, origin);
  }
  function close(layer, origin) {
    return collapse(layer, origin).then(function () {
      if (typeof layer._spatialRelease === 'function') {
        var release = layer._spatialRelease;
        layer._spatialRelease = null;
        release();
      }
    });
  }

  var scroll = {
    install: function () {
      try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
      if (scroll._on) return;
      scroll._on = true;
      window.addEventListener('scroll', scroll.note, { passive: true });
      window.addEventListener('popstate', scroll.restore);
      scroll.restore();
    },
    note: function () {
      var all = read(HIST);
      all[histKey()] = { x: window.scrollX, y: window.scrollY };
      write(HIST, all);
    },
    restore: function () {
      var rec = read(HIST)[histKey()];
      if (!rec) return false;
      window.scrollTo({ left: rec.x, top: rec.y, behavior: behavior() });
      return true;
    },
    rememberTab: function (id) {
      var all = read(TABS);
      all[String(id)] = { x: window.scrollX, y: window.scrollY };
      write(TABS, all);
    },
    restoreTab: function (id) {
      var rec = read(TABS)[String(id)];
      if (!rec) return false;
      window.scrollTo({ left: rec.x, top: rec.y, behavior: behavior() });
      return true;
    }
  };

  SN.spatial = {
    expand: expand,
    collapse: collapse,
    open: open,
    close: close,
    place: place,
    lock: lock,
    focusBack: focusBack,
    scroll: scroll,
    reduced: motionOff
  };
})();
