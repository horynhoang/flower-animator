/*
  Flower Animator - panel ScriptUI cho After Effects
  - Preset : copy / dan keyframe (value, speed, influence, interpolation, spatial tangent, roving),
             expression, effects va Layer Styles (ke ca key ben trong style)
  - Bay cap: animate cac cap hoa -> o
  - FFX    : ap Animation Preset .ffx cho nhieu layer

  Cai mot lan: chep vao "Scripts/ScriptUI Panels". Cac ban sau panel tu tai ve thu muc
  du lieu nguoi dung, nen khong can quyen admin.

  PHAT HANH: sua file trong src/, tang VERSION, chay "python build.py", day len nhanh main.
*/
(function FlowerAnimator(thisObj) {

    var VERSION = "4.1.0";
    var UPDATE_URL = "https://raw.githubusercontent.com/horynhoang/flower-animator/main/Flower_Animator.jsx";
    var SECTION = "FlowerAnimator";
    var END_MARK = "// END_OF_FLOWER_ANIMATOR";
    var G = $.global;

    var EPS = 0.0005;

    // ------------------------------------------------------------------
    // 1. HANG SO
    // ------------------------------------------------------------------
    var M = {
        XFORM: "ADBE Transform Group",
        POS: "ADBE Position",
        POSN: ["ADBE Position_0", "ADBE Position_1", "ADBE Position_2"],
        SCALE: "ADBE Scale",
        ROT: "ADBE Rotate Z",
        ROT3D: ["ADBE Orientation", "ADBE Rotate X", "ADBE Rotate Y"],
        OPA: "ADBE Opacity",
        FX: "ADBE Effect Parade",
        STYLES: "ADBE Layer Styles",
        BLEND: "ADBE Blend Options Group"
    };

    // AE khong cho addProperty() voi Layer Styles, chi them duoc qua lenh menu.
    var STYLE_CMD = {
        "dropShadow/enabled": 9000,
        "innerShadow/enabled": 9001,
        "outerGlow/enabled": 9002,
        "innerGlow/enabled": 9003,
        "bevelEmboss/enabled": 9004,
        "chromeFX/enabled": 9005,
        "solidFill/enabled": 9006,
        "gradientFill/enabled": 9007,
        "frameFX/enabled": 9008
    };

    // ------------------------------------------------------------------
    // 2. TIEN ICH
    // ------------------------------------------------------------------
    function isArr(v) { return v instanceof Array; }

    function has(list, item) {
        for (var i = 0; i < list.length; i++) { if (list[i] === item) return true; }
        return false;
    }

    function pushOnce(list, item) { if (!has(list, item)) list.push(item); }

    function plain(v) {
        if (!isArr(v)) return v;
        var out = [];
        for (var i = 0; i < v.length; i++) out.push(v[i]);
        return out;
    }

    // Dua mang ve dung n phan tu, thieu thi lay tu fallback
    function fit(v, n, fallback) {
        var out = [];
        for (var i = 0; i < n; i++) {
            if (i < v.length) out.push(v[i]);
            else out.push(isArr(fallback) ? fallback[i] : fallback);
        }
        return out;
    }

    function sameValue(a, b) {
        if (isArr(a) && isArr(b)) {
            if (a.length !== b.length) return false;
            for (var i = 0; i < a.length; i++) { if (Math.abs(a[i] - b[i]) > 0.00001) return false; }
            return true;
        }
        if ((typeof a === "number") && (typeof b === "number")) return Math.abs(a - b) < 0.00001;
        return a === b;
    }

    function shortList(list) {
        var s = list.slice(0, 3).join(", ");
        if (list.length > 3) s += "\u2026 (+" + (list.length - 3) + ")";
        return s;
    }

    // JSON rieng: ExtendScript khong dam bao co san doi tuong JSON
    function quote(s) {
        var out = '"';
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            if (c === 34) out += '\\"';
            else if (c === 92) out += "\\\\";
            else if ((c < 32) || (c > 126)) out += "\\u" + ("0000" + c.toString(16)).slice(-4);
            else out += s.charAt(i);
        }
        return out + '"';
    }

    function toJSON(v) {
        var i, parts;
        if ((v === null) || (v === undefined)) return "null";
        if (typeof v === "number") return isFinite(v) ? String(v) : "null";
        if (typeof v === "boolean") return v ? "true" : "false";
        if (typeof v === "string") return quote(v);
        parts = [];
        if (isArr(v)) {
            for (i = 0; i < v.length; i++) parts.push(toJSON(v[i]));
            return "[" + parts.join(",") + "]";
        }
        for (var k in v) {
            if (v.hasOwnProperty(k) && (v[k] !== undefined) && (typeof v[k] !== "function")) {
                parts.push(quote(k) + ":" + toJSON(v[k]));
            }
        }
        return "{" + parts.join(",\n") + "}";
    }

    // Parser tu viet, khong dung eval nen file preset la khong the chay code
    function fromJSON(text) {
        var p = 0;
        function fail() { throw new Error("JSON kh\u00f4ng h\u1ee3p l\u1ec7 (v\u1ecb tr\u00ed " + p + ")"); }
        function ws() {
            while (p < text.length) {
                var c = text.charCodeAt(p);
                if ((c === 32) || (c === 9) || (c === 10) || (c === 13) || (c === 65279)) p++;
                else break;
            }
        }
        function word(w, val) {
            if (text.substr(p, w.length) !== w) fail();
            p += w.length;
            return val;
        }
        function str() {
            var parts = [], start;
            p++;
            start = p;
            while (p < text.length) {
                var c = text.charAt(p);
                if (c === '"') { parts.push(text.substring(start, p)); p++; return parts.join(""); }
                if (c === "\\") {
                    parts.push(text.substring(start, p));
                    var e = text.charAt(p + 1);
                    p += 2;
                    if (e === "u") {
                        parts.push(String.fromCharCode(parseInt(text.substr(p, 4), 16)));
                        p += 4;
                    }
                    else if (e === "n") parts.push("\n");
                    else if (e === "r") parts.push("\r");
                    else if (e === "t") parts.push("\t");
                    else if (e === "b") parts.push(String.fromCharCode(8));
                    else if (e === "f") parts.push(String.fromCharCode(12));
                    else parts.push(e);
                    start = p;
                } else p++;
            }
            fail();
        }
        function num() {
            var s = p;
            while ((p < text.length) && ("+-0123456789.eE".indexOf(text.charAt(p)) >= 0)) p++;
            var n = Number(text.substring(s, p));
            if ((s === p) || isNaN(n)) fail();
            return n;
        }
        function val() {
            var out, k;
            ws();
            var c = text.charAt(p);
            if (c === "{") {
                out = {};
                p++; ws();
                if (text.charAt(p) === "}") { p++; return out; }
                while (true) {
                    ws();
                    if (text.charAt(p) !== '"') fail();
                    k = str(); ws();
                    if (text.charAt(p) !== ":") fail();
                    p++;
                    out[k] = val(); ws();
                    c = text.charAt(p); p++;
                    if (c === "}") return out;
                    if (c !== ",") fail();
                }
            }
            if (c === "[") {
                out = [];
                p++; ws();
                if (text.charAt(p) === "]") { p++; return out; }
                while (true) {
                    out.push(val()); ws();
                    c = text.charAt(p); p++;
                    if (c === "]") return out;
                    if (c !== ",") fail();
                }
            }
            if (c === '"') return str();
            if (c === "t") return word("true", true);
            if (c === "f") return word("false", false);
            if (c === "n") return word("null", null);
            return num();
        }
        var result = val();
        ws();
        if (p < text.length) fail();
        return result;
    }

    // ------------------------------------------------------------------
    // 3. DOC PROPERTY / KEYFRAME
    // ------------------------------------------------------------------
    var KI = KeyframeInterpolationType;

    function interpToStr(t) {
        if (t === KI.HOLD) return "H";
        if (t === KI.BEZIER) return "B";
        return "L";
    }

    function strToInterp(s) {
        if (s === "H") return KI.HOLD;
        if (s === "B") return KI.BEZIER;
        return KI.LINEAR;
    }

    function isReadable(prop) {
        var T = PropertyValueType, t = prop.propertyValueType;
        return has([T.ThreeD_SPATIAL, T.ThreeD, T.TwoD_SPATIAL, T.TwoD, T.OneD,
                    T.COLOR, T.LAYER_INDEX, T.MASK_INDEX], t);
    }

    function isSpatial(prop) {
        var t = prop.propertyValueType;
        return (t === PropertyValueType.ThreeD_SPATIAL) || (t === PropertyValueType.TwoD_SPATIAL);
    }

    // KeyframeEase la host object, phai tach thanh so [speed, influence] moi luu file duoc
    function easeToPlain(list) {
        var out = [];
        for (var i = 0; i < list.length; i++) out.push([list[i].speed, list[i].influence]);
        return out;
    }

    function readKey(prop, i, t0) {
        var k = {
            t: prop.keyTime(i) - t0,
            v: plain(prop.keyValue(i)),
            ii: interpToStr(prop.keyInInterpolationType(i)),
            io: interpToStr(prop.keyOutInterpolationType(i))
        };
        try {
            k.ei = easeToPlain(prop.keyInTemporalEase(i));
            k.eo = easeToPlain(prop.keyOutTemporalEase(i));
            k.tc = prop.keyTemporalContinuous(i);
            k.ta = prop.keyTemporalAutoBezier(i);
        } catch (e1) {}
        if (isSpatial(prop)) {
            try {
                k.si = plain(prop.keyInSpatialTangent(i));
                k.so = plain(prop.keyOutSpatialTangent(i));
                k.sc = prop.keySpatialContinuous(i);
                k.sa = prop.keySpatialAutoBezier(i);
                k.rv = prop.keyRoving(i);
            } catch (e2) {}
        }
        return k;
    }

    // Tra ve null neu khong co gi de copy
    function readProp(prop, t0, withExpr, withStatic) {
        if (!isReadable(prop)) return null;
        var node = { m: prop.matchName }, any = false;
        if (prop.numKeys > 0) {
            node.k = [];
            for (var i = 1; i <= prop.numKeys; i++) node.k.push(readKey(prop, i, t0));
            any = true;
        } else if (withStatic) {
            node.v = plain(prop.valueAtTime(t0, true));
            any = true;
        }
        if (withExpr && prop.canSetExpression && prop.expressionEnabled && (prop.expression !== "")) {
            node.x = prop.expression;
            any = true;
        }
        return any ? node : null;
    }

    function readGroup(group, t0, withExpr, lost) {
        var node = { m: group.matchName, n: group.name, c: [] };
        try { if (group.canSetEnabled) node.e = group.enabled; } catch (e0) {}
        for (var i = 1; i <= group.numProperties; i++) {
            var p = null, child = null;
            try {
                p = group.property(i);
                if (p.propertyType === PropertyType.PROPERTY) {
                    child = readProp(p, t0, withExpr, true);
                    if (!child && (p.propertyValueType !== PropertyValueType.NO_VALUE) && p.isModified) {
                        pushOnce(lost, group.name + " > " + p.name);
                    }
                    // Dai mau gradient co kieu NO_VALUE: script khong doc duoc
                    if ((p.propertyValueType === PropertyValueType.NO_VALUE) &&
                            (p.matchName === "gradientFill/gradient")) {
                        pushOnce(lost, group.name + " > " + p.name);
                    }
                } else {
                    child = readGroup(p, t0, withExpr, lost);
                }
            } catch (e1) { child = null; }
            if (child) { child.i = i; node.c.push(child); }
        }
        return node;
    }

    // Style chi that su ton tai tren layer khi canSetEnabled = true
    function styleExists(group) {
        try { return !!(group && group.canSetEnabled); } catch (e) { return false; }
    }

    function getStyles(layer) {
        try { return layer.property(M.STYLES); } catch (e) { return null; }
    }

    // ------------------------------------------------------------------
    // 4. GHI PROPERTY / KEYFRAME
    // ------------------------------------------------------------------
    function makeEase(list, n) {
        var out = [];
        for (var i = 0; i < n; i++) {
            var e = list[Math.min(i, list.length - 1)];
            out.push(new KeyframeEase(e[0], Math.max(0.1, Math.min(100, e[1]))));
        }
        return out;
    }

    function fitValue(prop, v) {
        if (!isArr(v)) return v;
        var cur = prop.value;
        return isArr(cur) ? fit(v, cur.length, cur) : v;
    }

    function writeKeys(prop, keys, start, offset) {
        var i, k, v, n, idx = [];
        var first = start + keys[0].t, last = start + keys[keys.length - 1].t;

        // Key cu nam xen giua se lam sai speed, nen don trong dung khoang duoc dan
        for (i = prop.numKeys; i >= 1; i--) {
            var kt = prop.keyTime(i);
            if ((kt > first - EPS) && (kt < last + EPS)) prop.removeKey(i);
        }

        for (i = 0; i < keys.length; i++) {
            v = fitValue(prop, plain(keys[i].v));
            if ((offset !== null) && (offset !== undefined)) {
                if (isArr(v)) { for (n = 0; n < v.length; n++) v[n] += (offset[n] || 0); }
                else v += offset;
            }
            prop.setValueAtTime(start + keys[i].t, v);
        }
        // Lay index sau khi moi key da co mat
        for (i = 0; i < keys.length; i++) idx.push(prop.nearestKeyIndex(start + keys[i].t));

        if (isSpatial(prop)) {
            for (i = 0; i < keys.length; i++) {
                k = keys[i];
                if (!k.si || !k.so) continue;
                try {
                    n = prop.keyInSpatialTangent(idx[i]).length;
                    prop.setSpatialAutoBezierAtKey(idx[i], false);
                    prop.setSpatialContinuousAtKey(idx[i], false);
                    prop.setSpatialTangentsAtKey(idx[i], fit(k.si, n, 0), fit(k.so, n, 0));
                    if (k.sc) prop.setSpatialContinuousAtKey(idx[i], true);
                    if (k.sa) prop.setSpatialAutoBezierAtKey(idx[i], true);
                } catch (e1) {}
            }
        }

        for (i = 0; i < keys.length; i++) {
            k = keys[i];
            try {
                if (k.ei && k.eo && ((k.ii === "B") || (k.io === "B"))) {
                    n = prop.keyInTemporalEase(idx[i]).length;
                    prop.setTemporalEaseAtKey(idx[i], makeEase(k.ei, n), makeEase(k.eo, n));
                }
            } catch (e2) {}
            // setTemporalEaseAtKey ep key thanh Bezier, nen interpolation phai dat sau
            try { prop.setInterpolationTypeAtKey(idx[i], strToInterp(k.ii), strToInterp(k.io)); } catch (e3) {}
            if ((k.ii === "B") && (k.io === "B")) {
                try {
                    if (k.tc) prop.setTemporalContinuousAtKey(idx[i], true);
                    if (k.ta) prop.setTemporalAutoBezierAtKey(idx[i], true);
                } catch (e4) {}
            }
        }

        // Roving dat cuoi cung (key dau va cuoi khong the roving)
        for (i = 1; i < keys.length - 1; i++) {
            if (keys[i].rv) { try { prop.setRovingAtKey(idx[i], true); } catch (e5) {} }
        }
    }

    function clearKeys(prop) {
        for (var i = prop.numKeys; i >= 1; i--) prop.removeKey(i);
    }

    function writeProp(prop, node, start, offset, failed) {
        try {
            if (node.k && node.k.length) {
                writeKeys(prop, node.k, start, offset);
            } else if (node.v !== undefined) {
                var v = fitValue(prop, plain(node.v));
                if ((prop.numKeys > 0) || !sameValue(plain(prop.valueAtTime(start, true)), v)) {
                    clearKeys(prop);
                    prop.setValue(v);
                }
            }
        } catch (e1) { pushOnce(failed, prop.name); }
        if (node.x) {
            try { prop.expression = node.x; } catch (e2) { pushOnce(failed, prop.name + " (expression)"); }
        }
    }

    function findChild(group, node) {
        var p = null;
        try {
            p = group.property(node.i);
            if (p && (!node.m || (p.matchName === node.m))) return p;
        } catch (e1) {}
        p = null;
        if (node.m) { try { p = group.property(node.m); } catch (e2) { p = null; } }
        return p;
    }

    function writeGroup(group, node, start, failed) {
        for (var i = 0; i < node.c.length; i++) {
            var cn = node.c[i], p = findChild(group, cn);
            if (!p) { pushOnce(failed, cn.n || cn.m || ("#" + cn.i)); continue; }
            if (cn.c) writeGroup(p, cn, start, failed);
            else writeProp(p, cn, start, null, failed);
        }
        if (node.e !== undefined) {
            try { if (group.canSetEnabled && (group.enabled !== node.e)) group.enabled = node.e; } catch (e) {}
        }
    }

    // ------------------------------------------------------------------
    // 5. PRESET: COPY
    // ------------------------------------------------------------------
    // opt: {pos, scale, rot, opa, expr, fx, styles}
    function buildPreset(layer, name, opt) {
        var t0 = layer.inPoint, lost = [], i, node, g;
        var preset = { ver: 4, name: name, xf: [] };
        var xf = layer.property(M.XFORM);

        function take(matchName) {
            var p = null, nd = null;
            try { p = xf.property(matchName); } catch (e) { p = null; }
            if (p) nd = readProp(p, t0, opt.expr, false);
            if (nd) preset.xf.push(nd);
        }

        if (xf) {
            if (opt.pos) {
                var pos = xf.property(M.POS);
                if (pos && pos.dimensionsSeparated) {
                    preset.sep = true;
                    take(M.POSN[0]); take(M.POSN[1]);
                    if (layer.threeDLayer) take(M.POSN[2]);
                } else take(M.POS);
            }
            if (opt.scale) take(M.SCALE);
            if (opt.rot) {
                take(M.ROT);
                if (layer.threeDLayer) { for (i = 0; i < M.ROT3D.length; i++) take(M.ROT3D[i]); }
            }
            if (opt.opa) take(M.OPA);
        }

        if (opt.fx) {
            g = layer.property(M.FX);
            if (g && (g.numProperties > 0)) {
                preset.fx = [];
                for (i = 1; i <= g.numProperties; i++) preset.fx.push(readGroup(g.property(i), t0, opt.expr, lost));
            }
        }

        if (opt.styles) {
            g = getStyles(layer);
            if (styleExists(g)) {
                var list = [], blend = null;
                for (i = 1; i <= g.numProperties; i++) {
                    var s = g.property(i);
                    if (s.matchName === M.BLEND) { blend = s; continue; }
                    if (!styleExists(s)) continue;
                    node = readGroup(s, t0, opt.expr, lost);
                    list.push(node);
                }
                if (list.length) {
                    preset.ls = { e: g.enabled, c: list };
                    if (blend) preset.ls.b = readGroup(blend, t0, opt.expr, lost);
                }
            }
        }

        preset.lost = lost;
        return preset;
    }

    function presetIsEmpty(p) {
        return !p.xf.length && !(p.fx && p.fx.length) && !p.ls;
    }

    function presetTags(p) {
        var t = [], i, m;
        for (i = 0; i < p.xf.length; i++) {
            m = p.xf[i].m;
            if ((m === M.POS) || has(M.POSN, m)) pushOnce(t, "P");
            else if (m === M.SCALE) pushOnce(t, "S");
            else if (m === M.OPA) pushOnce(t, "O");
            else pushOnce(t, "R");
        }
        if (p.fx && p.fx.length) t.push("FX");
        if (p.ls) t.push("Style");
        return t.join(" ");
    }

    // ------------------------------------------------------------------
    // 6. PRESET: DAN
    // ------------------------------------------------------------------
    function selectOnly(comp, layer) {
        var sel = comp.selectedLayers, i;
        for (i = 0; i < sel.length; i++) sel[i].selected = false;
        layer.selected = true;
    }

    function restoreSelection(comp, layers) {
        var sel = comp.selectedLayers, i;
        for (i = 0; i < sel.length; i++) sel[i].selected = false;
        for (i = 0; i < layers.length; i++) { try { layers[i].selected = true; } catch (e) {} }
    }

    function applyStyles(comp, layer, ls, start, failed) {
        var g = getStyles(layer), i, node, s;
        if (!g) { pushOnce(failed, "Layer Styles"); return; }
        for (i = 0; i < ls.c.length; i++) {
            node = ls.c[i];
            s = g.property(node.m);
            if (!styleExists(s) && STYLE_CMD[node.m]) {
                selectOnly(comp, layer);
                app.executeCommand(STYLE_CMD[node.m]);
                g = getStyles(layer);      // tham chieu cu co the het hieu luc
                s = g.property(node.m);
            }
            if (!styleExists(s)) { pushOnce(failed, node.n || node.m); continue; }
            writeGroup(s, node, start, failed);
        }
        g = getStyles(layer);
        if (ls.b) { try { writeGroup(g.property(M.BLEND), ls.b, start, failed); } catch (e1) {} }
        if (ls.e !== undefined) { try { if (g.canSetEnabled) g.enabled = ls.e; } catch (e2) {} }
    }

    function applyTransform(layer, preset, start, keepPos, failed) {
        var xf = layer.property(M.XFORM), i, node, p, off, cur, first, d;
        if (!xf || !preset.xf.length) return;

        // Dong bo trang thai Separate Dimensions truoc khi ghi Position
        for (i = 0; i < preset.xf.length; i++) {
            if ((preset.xf[i].m === M.POS) || has(M.POSN, preset.xf[i].m)) {
                try {
                    p = xf.property(M.POS);
                    if (!!p.dimensionsSeparated !== !!preset.sep) p.dimensionsSeparated = !!preset.sep;
                } catch (e1) {}
                break;
            }
        }

        for (i = 0; i < preset.xf.length; i++) {
            node = preset.xf[i];
            if (!layer.threeDLayer && (has(M.ROT3D, node.m) || (node.m === M.POSN[2]))) continue;
            p = null;
            try { p = xf.property(node.m); } catch (e2) { p = null; }
            if (!p) { pushOnce(failed, node.m); continue; }

            off = null;
            if (keepPos && node.k && node.k.length && ((node.m === M.POS) || has(M.POSN, node.m))) {
                cur = plain(p.valueAtTime(start, true));
                first = node.k[0].v;
                if (isArr(cur)) {
                    off = [];
                    for (d = 0; d < cur.length; d++) off.push(cur[d] - ((d < first.length) ? first[d] : cur[d]));
                } else off = cur - first;
            }
            writeProp(p, node, start, off, failed);
        }
    }

    function applyEffects(layer, list, start, failed) {
        var g = layer.property(M.FX), i, eff;
        if (!g) { pushOnce(failed, "Effects"); return; }
        for (i = 0; i < list.length; i++) {
            eff = null;
            // Ghi xong tung effect roi moi them effect ke: addProperty lam tham chieu cu het hieu luc
            try { eff = g.addProperty(list[i].m); } catch (e1) { eff = null; }
            if (!eff) { pushOnce(failed, list[i].n || list[i].m); continue; }
            try { if (list[i].n && (eff.name !== list[i].n)) eff.name = list[i].n; } catch (e2) {}
            writeGroup(eff, list[i], start, failed);
        }
    }

    function applyPreset(comp, layers, preset, keepPos) {
        var start = comp.time, failed = [], i, done = 0;
        app.beginUndoGroup("Flower Animator: d\u00e1n preset");
        try {
            if (preset.ls) { try { comp.openInViewer(); } catch (e0) {} }
            for (i = 0; i < layers.length; i++) {
                try {
                    if (preset.ls) applyStyles(comp, layers[i], preset.ls, start, failed);
                    applyTransform(layers[i], preset, start, keepPos, failed);
                    if (preset.fx && preset.fx.length) applyEffects(layers[i], preset.fx, start, failed);
                    done++;
                } catch (e1) { pushOnce(failed, layers[i].name + ": " + e1.message); }
            }
            restoreSelection(comp, layers);
        } finally {
            app.endUndoGroup();
        }
        return { done: done, failed: failed };
    }

    // ------------------------------------------------------------------
    // 7. DOC PRESET CU (v1.4 - v3.2)
    // ------------------------------------------------------------------
    function upgradePreset(old) {
        if (!old || (typeof old !== "object")) return null;
        if (old.ver === 4) {
            if (!isArr(old.xf)) old.xf = [];
            return old;
        }
        var map = { "Position": M.POS, "Scale": M.SCALE, "Rotation": M.ROT, "Opacity": M.OPA };
        var out = { ver: 4, name: String(old.name || "Preset"), xf: [], lost: [] };
        var src = old.keyframes || {}, i, j, k, node, list;

        function oldInterp(v) {
            if (v === undefined || v === null) return "B";
            if (Number(v) === Number(KI.HOLD)) return "H";
            if (Number(v) === Number(KI.LINEAR)) return "L";
            return "B";
        }
        function oldEase(e) {
            if (!isArr(e) || !e.length) return undefined;
            var r = [];
            for (var q = 0; q < e.length; q++) {
                if (!e[q] || (typeof e[q].speed !== "number") || (typeof e[q].influence !== "number")) return undefined;
                r.push([e[q].speed, e[q].influence]);
            }
            return r;
        }

        for (var name in map) {
            if (!map.hasOwnProperty(name)) continue;
            node = { m: map[name] };
            list = src[name];
            if (isArr(list) && list.length) {
                node.k = [];
                for (i = 0; i < list.length; i++) {
                    k = list[i];
                    node.k.push({
                        t: k.time, v: k.value,
                        ii: oldInterp(k.interpolationIn), io: oldInterp(k.interpolationOut),
                        ei: oldEase(k.easeIn), eo: oldEase(k.easeOut)
                    });
                }
            }
            if (src[name + "_expr"]) node.x = src[name + "_expr"];
            if (node.k || node.x) out.xf.push(node);
        }

        if (isArr(old.effects) && old.effects.length) {
            out.fx = [];
            for (i = 0; i < old.effects.length; i++) {
                var oe = old.effects[i], ne = { m: oe.matchName, n: oe.name, c: [] };
                for (j = 0; j < oe.properties.length; j++) {
                    var op = oe.properties[j];
                    node = { i: j + 1 };
                    if (op.keyframes && op.keyframes.length) {
                        node.k = [];
                        for (k = 0; k < op.keyframes.length; k++) {
                            node.k.push({ t: op.keyframes[k].time, v: op.keyframes[k].value, ii: "L", io: "L" });
                        }
                    } else if ((op.value !== undefined) && (op.value !== null)) node.v = op.value;
                    if (op.hasExpression) node.x = op.expression;
                    if (node.k || (node.v !== undefined) || node.x) ne.c.push(node);
                }
                out.fx.push(ne);
            }
        }

        if (old.layerStyles) {
            var styles = [];
            for (var sn in old.layerStyles) {
                if (old.layerStyles.hasOwnProperty(sn) && STYLE_CMD[sn]) styles.push({ m: sn, e: true, c: [] });
            }
            if (styles.length) out.ls = { e: true, c: styles };
        }
        return out;
    }

    // ------------------------------------------------------------------
    // 8. FILE
    // ------------------------------------------------------------------
    function projectPresetFile() {
        if (!app.project || !app.project.file) return null;
        var f = app.project.file;
        // path/name deu o dang URI, nen ten co dau hoac khoang trang van dung (cung ten file voi ban cu)
        return new File(f.path + "/" + f.name + ".flowerpreset.json");
    }

    function writePresets(file, presets) {
        file.encoding = "UTF-8";
        if (!file.open("w")) {
            throw new Error("Kh\u00f4ng ghi \u0111\u01b0\u1ee3c file. B\u1eadt Preferences > Scripting & Expressions > " +
                            "Allow Scripts to Write Files and Access Network.");
        }
        var ok = file.write(toJSON(presets));
        file.close();
        if (!ok) throw new Error("Ghi file b\u1ecb l\u1ed7i.");
    }

    function readPresets(file) {
        file.encoding = "UTF-8";
        if (!file.open("r")) throw new Error("Kh\u00f4ng m\u1edf \u0111\u01b0\u1ee3c file.");
        var text = file.read();
        file.close();
        var data = fromJSON(text), out = [], p;
        if (!isArr(data)) throw new Error("File kh\u00f4ng ph\u1ea3i danh s\u00e1ch preset.");
        for (var i = 0; i < data.length; i++) {
            p = upgradePreset(data[i]);
            if (p) out.push(p);
        }
        return out;
    }

    // ------------------------------------------------------------------
    // 9. BAY CAP HOA -> O
    // ------------------------------------------------------------------
    var EASES = ["Kh\u00f4ng ease (Linear)", "Ease In (ch\u1eadm \u2192 nhanh)", "Ease Out (nhanh \u2192 ch\u1eadm)",
                 "Ease In-Out (m\u1ec1m 2 \u0111\u1ea7u)", "Expo (t\u0103ng t\u1ed1c g\u1eaft)", "Back (v\u01b0\u1ee3t \u0111\u00edch r\u1ed3i v\u1ec1)"];

    function animKeys(from, to, dur, easeIndex, frame) {
        var zero = [], i, over = [], mid, frames;
        for (i = 0; i < from.length; i++) zero.push(0);
        function key(t, v, ii, io, infIn, infOut) {
            return { t: t, v: v, ii: ii, io: io, ei: [[0, infIn]], eo: [[0, infOut]], si: zero, so: zero };
        }
        if (easeIndex === 1) return [key(0, from, "B", "B", 33, 75), key(dur, to, "L", "L", 33, 33)];
        if (easeIndex === 2) return [key(0, from, "L", "L", 33, 33), key(dur, to, "B", "B", 75, 33)];
        if (easeIndex === 3) return [key(0, from, "B", "B", 33, 33), key(dur, to, "B", "B", 33, 33)];
        if (easeIndex === 4) return [key(0, from, "B", "B", 80, 80), key(dur, to, "B", "B", 80, 80)];
        if (easeIndex === 5) {
            frames = Math.round(dur / frame);
            if (frames < 3) return animKeys(from, to, dur, 3, frame);
            mid = Math.min(frames - 1, Math.round(frames * 0.7)) * frame;
            for (i = 0; i < from.length; i++) over.push(to[i] + (to[i] - from[i]) * 0.1);
            return [key(0, from, "B", "B", 33, 40), key(mid, over, "B", "B", 60, 40), key(dur, to, "B", "B", 50, 33)];
        }
        return [key(0, from, "L", "L", 33, 33), key(dur, to, "L", "L", 33, 33)];
    }

    function positionAt(layer, t) {
        var xf = layer.property(M.XFORM), p = xf.property(M.POS);
        if (!p.dimensionsSeparated) return plain(p.valueAtTime(t, true));
        var out = [xf.property(M.POSN[0]).valueAtTime(t, true), xf.property(M.POSN[1]).valueAtTime(t, true)];
        out.push(layer.threeDLayer ? xf.property(M.POSN[2]).valueAtTime(t, true) : 0);
        return out;
    }

    function animatePairs(comp, layers, frames, easeIndex, template, tOpt) {
        var now = comp.time, dur = frames * comp.frameDuration;
        var plan = [], tpl = [], failed = [], i, j, m;
        var copyList = [M.SCALE, M.ROT, M.OPA];

        if (template) {
            var want = [tOpt.scale, tOpt.rot, tOpt.opa];
            for (i = 0; i < copyList.length; i++) {
                if (!want[i]) continue;
                var nd = readProp(template.property(M.XFORM).property(copyList[i]), template.inPoint, false, false);
                if (nd) tpl.push(nd);
            }
        }

        // Doc het gia tri truoc khi sua, de cap sau khong bi anh huong boi cap truoc
        for (i = 0; i < layers.length; i += 2) {
            var src = layers[i], vals = [];
            for (j = 0; j < copyList.length; j++) {
                vals.push(plain(src.property(M.XFORM).property(copyList[j]).valueAtTime(now, true)));
            }
            plan.push({ src: src, from: positionAt(src, now), to: positionAt(layers[i + 1], now), vals: vals });
        }

        app.beginUndoGroup("Flower Animator: bay c\u1eb7p");
        try {
            for (i = 0; i < plan.length; i++) {
                var it = plan[i], flower = it.src, nl = flower.duplicate(), xf, p, fx;
                if (now > flower.inPoint + EPS) {
                    if (flower.outPoint > now) flower.outPoint = now;
                } else flower.enabled = false;

                nl.startTime = now;
                nl.inPoint = now;
                nl.moveToBeginning();

                fx = nl.property(M.FX);
                if (fx) { for (j = fx.numProperties; j >= 1; j--) { try { fx.property(j).remove(); } catch (e1) {} } }

                xf = nl.property(M.XFORM);
                for (j = 0; j < copyList.length; j++) {
                    p = xf.property(copyList[j]);
                    clearKeys(p);
                    try { p.setValue(it.vals[j]); } catch (e2) {}
                }
                p = xf.property(M.POS);
                if (p.dimensionsSeparated) p.dimensionsSeparated = false;
                clearKeys(p);
                writeKeys(p, animKeys(it.from, it.to, dur, easeIndex, comp.frameDuration), now, null);

                for (m = 0; m < tpl.length; m++) writeProp(xf.property(tpl[m].m), tpl[m], now, null, failed);
            }
        } finally {
            app.endUndoGroup();
        }
        return { done: plan.length, failed: failed };
    }

    // ------------------------------------------------------------------
    // 10. TU CAP NHAT
    // ------------------------------------------------------------------
    function getSetting(key, def) {
        try { if (app.settings.haveSetting(SECTION, key)) return app.settings.getSetting(SECTION, key); } catch (e) {}
        return def;
    }
    function saveSetting(key, value) { try { app.settings.saveSetting(SECTION, key, String(value)); } catch (e) {} }

    function cacheFile() { return new File(Folder.userData.fsName + "/FlowerAnimator/Flower_Animator.jsx"); }
    function quietRemove(f) { try { if (f.exists) f.remove(); } catch (e) {} }

    function readText(f) {
        f.encoding = "UTF-8";
        if (!f.open("r")) return "";
        var t = f.read();
        f.close();
        return t;
    }

    // Tra ve "" neu noi dung khong phai ban day du cua chinh script nay
    function versionOf(text) {
        if (text.indexOf("(function FlowerAnimator(") < 0) return "";
        if (text.replace(/\s+$/, "").slice(-END_MARK.length) !== END_MARK) return "";
        var m = /var VERSION = "(\d+\.\d+\.\d+)"/.exec(text);
        return m ? m[1] : "";
    }

    function isNewer(a, b) {
        if (!a) return false;
        var x = a.split("."), y = b.split("."), d;
        for (var i = 0; i < 3; i++) {
            d = parseInt(x[i], 10) - parseInt(y[i], 10);
            if (d !== 0) return d > 0;
        }
        return false;
    }

    function clearPanel(p) { while (p.children.length > 0) p.remove(p.children[0]); }

    // Chay ban da tai ve neu no moi hon file nay. state: preset dang mo can giu lai
    function runCached(host, state) {
        var f = cacheFile();
        if (!f.exists || !isNewer(versionOf(readText(f)), VERSION)) return false;
        G.FlowerAnimatorHost = { host: host, state: state };
        try { $.evalFile(f); return true; }
        catch (e) {
            quietRemove(f);
            if (host instanceof Panel) clearPanel(host);
            alert("B\u1ea3n c\u1eadp nh\u1eadt b\u1ecb l\u1ed7i n\u00ean \u0111\u00e3 \u0111\u01b0\u1ee3c g\u1ee1, panel quay v\u1ec1 v" + VERSION + ".\n" + e.toString(), "Flower Animator");
            return false;
        }
        finally { G.FlowerAnimatorHost = null; }
    }

    // Tra ve {status: "updated" | "current" | "error", msg}
    function checkUpdate() {
        var target = cacheFile(), tmp = new File(target.fsName + ".tmp"), text = "", v;
        if (!target.parent.exists && !target.parent.create()) {
            return { status: "error", msg: "H\u00e3y b\u1eadt Allow Scripts to Write Files and Access Network trong Preferences." };
        }
        quietRemove(tmp);
        var cmd = (($.os.indexOf("Windows") >= 0) ? "curl.exe" : "/usr/bin/curl") +
            " -fsSL --proto =https --proto-redir =https --connect-timeout 4 --max-time 10 " +
            "\"" + UPDATE_URL + "?t=" + (new Date()).getTime() + "\"";
        try {
            system.callSystem(cmd + " -o \"" + tmp.fsName + "\"");
            if (tmp.exists) text = readText(tmp);
            // Ten nguoi dung co dau: curl co the khong mo duoc duong dan, nen doc thang ket qua
            else if (/[^\x20-\x7E]/.test(tmp.fsName)) text = system.callSystem(cmd);
        } catch (e) {
            return { status: "error", msg: "Kh\u00f4ng ki\u1ec3m tra \u0111\u01b0\u1ee3c b\u1ea3n m\u1edbi: " + e.message };
        }
        quietRemove(tmp);
        text = String(text).replace(/\r\n?/g, "\n");
        v = versionOf(text);
        if (!v) return { status: "error", msg: "Kh\u00f4ng t\u1ea3i \u0111\u01b0\u1ee3c b\u1ea3n m\u1edbi (m\u1ea5t m\u1ea1ng ho\u1eb7c GitHub kh\u00f4ng ph\u1ea3n h\u1ed3i)." };
        if (!isNewer(v, VERSION)) return { status: "current", msg: "v" + VERSION + " \u0111\u00e3 l\u00e0 b\u1ea3n m\u1edbi nh\u1ea5t." };
        target.encoding = "UTF-8";
        target.lineFeed = "Unix";
        if (!target.open("w")) return { status: "error", msg: "Kh\u00f4ng ghi \u0111\u01b0\u1ee3c " + target.fsName };
        target.write(text);
        target.close();
        if (versionOf(readText(target)) !== v) {
            quietRemove(target);
            return { status: "error", msg: "B\u1ea3n c\u1eadp nh\u1eadt ch\u01b0a \u0111\u01b0\u1ee3c l\u01b0u tr\u1ecdn v\u1eb9n." };
        }
        return { status: "updated", msg: "\u0110\u00e3 c\u1eadp nh\u1eadt l\u00ean v" + v };
    }

    // ------------------------------------------------------------------
    // 11. GIAO DIEN
    // ------------------------------------------------------------------
    function buildUI(thisObj, state) {

        var presets = [], dirty = false, ffxFile = null;

        var win = (thisObj instanceof Panel) ? thisObj
                : new Window("palette", "Flower Animator", undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 6;
        win.margins = 10;

        var lightTheme = false;
        try {
            var bgc = win.graphics.backgroundColor.color;
            lightTheme = ((bgc[0] + bgc[1] + bgc[2]) / 3) > 0.55;
        } catch (eTheme) {}

        var C = lightTheme ? {
            accent: [0.45, 0.76, 0.92, 1], accentHi: [0.56, 0.83, 0.96, 1], onAccent: [0.04, 0.15, 0.22, 1],
            base: [0.80, 0.80, 0.80, 1], baseHi: [0.73, 0.73, 0.73, 1], text: [0.13, 0.13, 0.13, 1], dim: [0.38, 0.38, 0.38, 1]
        } : {
            accent: [0.53, 0.81, 0.92, 1], accentHi: [0.67, 0.88, 0.97, 1], onAccent: [0.04, 0.15, 0.22, 1],
            base: [0.24, 0.24, 0.25, 1], baseHi: [0.32, 0.32, 0.34, 1], text: [0.88, 0.88, 0.88, 1], dim: [0.60, 0.60, 0.62, 1]
        };

        var FONT = null, FONT_B = null;
        try {
            var fam = ($.os.indexOf("Windows") >= 0) ? "Segoe UI" : "Helvetica Neue";
            FONT = ScriptUI.newFont(fam, "REGULAR", 11);
            FONT_B = ScriptUI.newFont(fam, "BOLD", 11);
        } catch (eFont) {}

        function roundFill(g, w, h, r, color) {
            var b = g.newBrush(g.BrushType.SOLID_COLOR, color), d = r * 2;
            function part(kind, x, y, pw, ph) {
                g.newPath();
                if (kind === "e") g.ellipsePath(x, y, pw, ph); else g.rectPath(x, y, pw, ph);
                g.fillPath(b);
            }
            part("r", r, 0, w - d, h);
            part("r", 0, r, w, h - d);
            part("e", 0, 0, d, d);
            part("e", w - d, 0, d, d);
            part("e", 0, h - d, d, d);
            part("e", w - d, h - d, d, d);
        }

        // kind: "main" | "soft" | "chip"
        function flatButton(parent, label, kind, tip, minW) {
            var b = parent.add("button", undefined, label);
            b.helpTip = tip || "";
            b.preferredSize = [minW || 50, (kind === "main") ? 30 : 24];
            b.minimumSize = [30, (kind === "main") ? 30 : 24];
            // Trong cot, nut phai can "top" de giu dung thu tu khi panel bi keo gian
            b.alignment = ["fill", (parent.orientation === "row") ? "center" : "top"];
            b.on = false;
            b.onDraw = function (state) {
                var g = this.graphics;
                try {
                    var w = this.size[0], h = this.size[1];
                    var hot = !!(state && state.mouseOver), down = !!(state && state.leftButtonPressed);
                    var strong = (kind === "main") || (this.on && (kind === "chip"));
                    var font = strong ? FONT_B : FONT;
                    var col = strong ? C.onAccent : ((this.on || (kind === "soft")) ? C.text : C.dim);
                    if (strong) {
                        roundFill(g, w, h, 4, (hot && !down) ? C.accentHi : C.accent);
                    } else {
                        roundFill(g, w, h, 4, (hot && !down) ? C.baseHi : C.base);
                    }
                    var pen = g.newPen(g.PenType.SOLID_COLOR, col, 1);
                    var sz = font ? g.measureString(this.text, font) : g.measureString(this.text);
                    var x = Math.max(2, (w - sz[0]) / 2), y = (h - sz[1]) / 2;
                    if (font) g.drawString(this.text, pen, x, y, font); else g.drawString(this.text, pen, x, y);
                } catch (e) {
                    try { g.drawOSControl(); } catch (e2) {}
                }
            };
            return b;
        }

        function redraw(ctrl) { try { ctrl.notify("onDraw"); } catch (e) {} }

        function group(parent, orientation, spacing) {
            var g = parent.add("group");
            g.orientation = orientation;
            g.alignment = ["fill", "top"];
            g.alignChildren = (orientation === "row") ? ["fill", "center"] : ["fill", "top"];
            g.spacing = (spacing === undefined) ? 4 : spacing;
            g.margins = 0;
            return g;
        }

        function caption(parent, text) {
            var s = parent.add("statictext", undefined, text);
            try { s.graphics.foregroundColor = s.graphics.newPen(s.graphics.PenType.SOLID_COLOR, C.dim, 1); } catch (e) {}
            return s;
        }

        // Tieu de muc, co duong ke ngan cach voi muc phia tren
        function section(text, first) {
            if (!first) {
                var line = win.add("panel");
                line.alignment = ["fill", "top"];
                line.preferredSize = [220, 2];
                line.minimumSize = [30, 2];
                line.maximumSize = [10000, 2];
            }
            var s = win.add("statictext", undefined, text);
            s.alignment = ["fill", "top"];
            try {
                if (FONT_B) s.graphics.font = FONT_B;
                s.graphics.foregroundColor = s.graphics.newPen(s.graphics.PenType.SOLID_COLOR, lightTheme ? C.text : C.accent, 1);
            } catch (e) {}
            return s;
        }

        // --- Muc 1: Preset ---
        section("PRESET", true);
        var gChips = group(win, "column", 4);
        var chipRow1 = group(gChips, "row", 4), chipRow2 = group(gChips, "row", 4);

        function chip(parent, label, on, tip, w) {
            var b = flatButton(parent, label, "chip", tip, w);
            b.on = on;
            b.onClick = function () { this.on = !this.on; redraw(this); };
            return b;
        }
        var chPos = chip(chipRow1, "Position", true, "Key Position, g\u1ed3m c\u1ea3 \u0111\u01b0\u1eddng cong chuy\u1ec3n \u0111\u1ed9ng", 58);
        var chScale = chip(chipRow1, "Scale", true, "Key Scale", 58);
        var chRot = chip(chipRow1, "Rotation", true, "Key Rotation (v\u00e0 X/Y/Orientation n\u1ebfu layer 3D)", 58);
        var chOpa = chip(chipRow1, "Opacity", true, "Key Opacity", 58);
        var chStyle = chip(chipRow2, "Layer Styles", true, "To\u00e0n b\u1ed9 style: b\u1eadt/t\u1eaft, th\u00f4ng s\u1ed1, key", 79);
        var chFx = chip(chipRow2, "Effects", false, "To\u00e0n b\u1ed9 effect: th\u00f4ng s\u1ed1, key", 79);
        var chExpr = chip(chipRow2, "Expression", false, "Expression c\u1ee7a c\u00e1c th\u00e0nh ph\u1ea7n \u0111ang ch\u1ecdn", 79);

        var btnCopy = flatButton(win, "Copy t\u1eeb layer \u0111ang ch\u1ecdn", "main", "Ch\u1ecdn \u0111\u00fang 1 layer ngu\u1ed3n");

        var list = win.add("listbox", undefined, [], { multiselect: false });
        list.alignment = ["fill", "fill"];
        list.preferredSize = [244, 96];
        list.minimumSize = [120, 50];
        list.helpTip = "Double-click: d\u00e1n v\u00e0o layer \u0111ang ch\u1ecdn. Shift + Delete: xo\u00e1 preset.";

        var ckKeep = win.add("checkbox", undefined, "Gi\u1eef v\u1ecb tr\u00ed hi\u1ec7n t\u1ea1i khi d\u00e1n Position");
        ckKeep.value = true;
        ckKeep.alignment = ["fill", "top"];

        var btnApply = flatButton(win, "D\u00e1n v\u00e0o c\u00e1c layer \u0111ang ch\u1ecdn", "main", "D\u00e1n t\u1ea1i v\u1ecb tr\u00ed con tr\u1ecf th\u1eddi gian (CTI)");
        btnApply.alignment = ["fill", "top"];

        var rowA = group(win, "row", 4);
        rowA.alignment = ["fill", "top"];
        var btnRename = flatButton(rowA, "\u0110\u1ed5i t\u00ean", "soft", "\u0110\u1ed5i t\u00ean preset \u0111ang ch\u1ecdn");
        var btnDel = flatButton(rowA, "Xo\u00e1", "soft", "Xo\u00e1 preset \u0111ang ch\u1ecdn");
        var btnClear = flatButton(rowA, "Xo\u00e1 h\u1ebft", "soft", "Xo\u00e1 to\u00e0n b\u1ed9 danh s\u00e1ch");

        var rowB = group(win, "row", 4);
        rowB.alignment = ["fill", "top"];
        var btnSave = flatButton(rowB, "L\u01b0u", "soft", "L\u01b0u c\u1ea1nh file project (.aep), l\u1ea7n sau t\u1ef1 n\u1ea1p");
        var btnLoad = flatButton(rowB, "N\u1ea1p l\u1ea1i", "soft", "N\u1ea1p preset \u0111\u00e3 l\u01b0u c\u1ea1nh project");
        var btnExport = flatButton(rowB, "Xu\u1ea5t\u2026", "soft", "L\u01b0u ra file .json b\u1ea5t k\u1ef3");
        var btnImport = flatButton(rowB, "Nh\u1eadp\u2026", "soft", "Th\u00eam preset t\u1eeb file .json (\u0111\u1ecdc \u0111\u01b0\u1ee3c file b\u1ea3n c\u0169)");

        // --- Muc 2: Bay cap ---
        section("BAY C\u1eb6P  (hoa 1, \u00f4 1, hoa 2, \u00f4 2\u2026)");
        function field(parent, label) {
            var g = group(parent, "row", 6);
            var s = g.add("statictext", undefined, label);
            s.alignment = ["left", "center"];
            s.preferredSize = [62, 20];
            return g;
        }
        var fFrames = field(win, "S\u1ed1 frame");
        var edFrames = fFrames.add("edittext", undefined, "10");
        edFrames.characters = 4;
        edFrames.alignment = ["left", "center"];
        var ddEase = fFrames.add("dropdownlist", undefined, EASES);
        ddEase.preferredSize = [130, 24];
        ddEase.helpTip = "Ki\u1ec3u ease c\u1ee7a chuy\u1ec3n \u0111\u1ed9ng";
        ddEase.selection = 3;
        var fTpl = field(win, "Layer m\u1eabu");
        var ddTpl = fTpl.add("dropdownlist", undefined, ["Kh\u00f4ng d\u00f9ng"]);
        ddTpl.preferredSize = [110, 24];
        ddTpl.helpTip = "Layer c\u00f3 s\u1eb5n key Scale / Rotation / Opacity \u0111\u1ec3 ch\u00e9p sang hoa";
        ddTpl.selection = 0;
        var btnRefresh = flatButton(fTpl, "L\u00e0m m\u1edbi", "soft", "\u0110\u1ecdc l\u1ea1i danh s\u00e1ch layer c\u1ee7a comp", 56);
        btnRefresh.alignment = ["right", "center"];
        var rowT = group(win, "row", 4);
        var tScale = chip(rowT, "Scale", true, "L\u1ea5y key Scale c\u1ee7a layer m\u1eabu", 58);
        var tRot = chip(rowT, "Rotation", true, "L\u1ea5y key Rotation c\u1ee7a layer m\u1eabu", 58);
        var tOpa = chip(rowT, "Opacity", true, "L\u1ea5y key Opacity c\u1ee7a layer m\u1eabu", 58);
        var btnAnim = flatButton(win, "Animate c\u00e1c c\u1eb7p \u0111\u00e3 ch\u1ecdn", "main", "B\u1eaft \u0111\u1ea7u t\u1eeb v\u1ecb tr\u00ed CTI");

        // --- Muc 3: FFX ---
        section("ANIMATION PRESET (.ffx)");
        var txFfx = caption(win, "Ch\u01b0a ch\u1ecdn file");
        txFfx.truncate = "middle";
        txFfx.preferredSize = [220, 18];
        var rowF = group(win, "row", 4);
        var btnPick = flatButton(rowF, "Ch\u1ecdn .ffx\u2026", "soft", "Ch\u1ecdn file Animation Preset", 90);
        var btnFfx = flatButton(rowF, "\u00c1p v\u00e0o layer ch\u1ecdn", "main", "\u00c1p file .ffx v\u00e0o c\u00e1c layer \u0111ang ch\u1ecdn", 130);

        // --- Trang thai ---
        var status = caption(win, "S\u1eb5n s\u00e0ng");
        status.alignment = ["fill", "top"];
        status.truncate = "end";
        status.preferredSize = [220, 18];
        function say(msg) { status.text = msg; status.helpTip = msg; }

        // --- Cap nhat ---
        var rowU = group(win, "row", 6);
        var txVer = caption(rowU, "v" + VERSION);
        txVer.alignment = ["left", "center"];
        var ckAuto = rowU.add("checkbox", undefined, "T\u1ef1 c\u1eadp nh\u1eadt");
        ckAuto.helpTip = "M\u1ed7i ng\u00e0y ki\u1ec3m tra GitHub m\u1ed9t l\u1ea7n khi b\u1ea1n d\u00f9ng panel, c\u00f3 b\u1ea3n m\u1edbi th\u00ec t\u1ef1 c\u00e0i.";
        ckAuto.value = (getSetting("autoUpdate", "1") === "1");
        ckAuto.alignment = ["fill", "center"];
        var btnUpdate = flatButton(rowU, "Ki\u1ec3m tra b\u1ea3n m\u1edbi", "soft", "T\u1ea3i v\u00e0 ch\u1ea1y b\u1ea3n m\u1edbi ngay, kh\u00f4ng c\u1ea7n kh\u1edfi \u0111\u1ed9ng l\u1ea1i AE", 110);
        btnUpdate.alignment = ["right", "center"];

        // ------------------------------------------------------------------
        // 12. SU KIEN
        // ------------------------------------------------------------------
        // Moi nut deu chay qua day: loi bat ngo hien thong bao, khong lam treo panel
        function safe(fn) {
            return function () {
                try { fn(); } catch (e) {
                    alert("L\u1ed7i: " + e.message + (e.line ? "\n(d\u00f2ng " + e.line + ")" : ""), "Flower Animator");
                    say("L\u1ed7i: " + e.message);
                }
            };
        }

        function activeComp() {
            var c = app.project ? app.project.activeItem : null;
            if (c && (c instanceof CompItem)) return c;
            say("H\u00e3y m\u1edf m\u1ed9t composition tr\u01b0\u1edbc.");
            return null;
        }

        function snapshot(layers) {
            var out = [];
            for (var i = 0; i < layers.length; i++) out.push(layers[i]);
            return out;
        }

        function refreshList(selectIndex) {
            list.removeAll();
            for (var i = 0; i < presets.length; i++) list.add("item", presets[i].name + "    [" + presetTags(presets[i]) + "]");
            if ((selectIndex >= 0) && (selectIndex < presets.length)) list.selection = selectIndex;
        }

        var tplLayers = [], tplSignature = "";
        function layerSignature() {
            var c = app.project ? app.project.activeItem : null, parts = [];
            if (!c || !(c instanceof CompItem)) return "";
            parts.push(c.id);
            for (var i = 1; i <= c.numLayers; i++) parts.push(c.layer(i).name);
            return parts.join("|");
        }
        // Re chuot vao dong "Layer mau" la danh sach tu cap nhat neu comp da thay doi
        fTpl.addEventListener("mouseover", function () {
            try { if (layerSignature() !== tplSignature) refreshLayers(); } catch (e) {}
        });
        function refreshLayers() {
            var c = app.project ? app.project.activeItem : null, i;
            var old = (ddTpl.selection && (ddTpl.selection.index > 0)) ? tplLayers[ddTpl.selection.index - 1] : null;
            var oldIndex = 0;
            try { if (old && c && (old.containingComp.id === c.id)) oldIndex = old.index; } catch (e) {}
            ddTpl.removeAll();
            ddTpl.add("item", "Kh\u00f4ng d\u00f9ng");
            tplLayers = [];
            var pick = 0;
            if (c && (c instanceof CompItem)) {
                for (i = 1; i <= c.numLayers; i++) {
                    tplLayers.push(c.layer(i));
                    ddTpl.add("item", i + ". " + c.layer(i).name);
                    if (oldIndex === i) pick = i;
                }
            }
            ddTpl.selection = pick;
            tplSignature = layerSignature();
        }

        function selectedIndex() {
            if (list.selection === null) { say("H\u00e3y ch\u1ecdn m\u1ed9t preset trong danh s\u00e1ch."); return -1; }
            return list.selection.index;
        }

        btnCopy.onClick = safe(function () {
            var c = activeComp(); if (!c) return;
            if (c.selectedLayers.length !== 1) { say("Ch\u1ecdn \u0111\u00fang 1 layer \u0111\u1ec3 copy."); return; }
            var layer = c.selectedLayers[0];
            var p = buildPreset(layer, "", {
                pos: chPos.on, scale: chScale.on, rot: chRot.on, opa: chOpa.on,
                expr: chExpr.on, fx: chFx.on, styles: chStyle.on
            });
            if (presetIsEmpty(p)) { say("Layer kh\u00f4ng c\u00f3 key / style n\u00e0o thu\u1ed9c c\u00e1c m\u1ee5c \u0111ang b\u1eadt."); return; }
            var name = prompt("\u0110\u1eb7t t\u00ean preset:", layer.name, "Flower Animator");
            if (!name) return;
            p.name = name;
            presets.push(p);
            dirty = true;
            refreshList(presets.length - 1);
            say("\u0110\u00e3 copy: " + presetTags(p));
            if (p.lost.length) {
                alert("\u0110\u00e3 copy, nh\u01b0ng After Effects kh\u00f4ng cho script \u0111\u1ecdc:\n- " + p.lost.join("\n- ") +
                      "\n\nMu\u1ed1n gi\u1eef \u0111\u1ee7 ph\u1ea7n n\u00e0y, h\u00e3y l\u01b0u layer th\u00e0nh Animation Preset r\u1ed3i d\u00f9ng m\u1ee5c Animation Preset (.ffx).", "Flower Animator");
            }
            delete p.lost;
        });

        function doApply() {
            var c = activeComp(); if (!c) return;
            var i = selectedIndex(); if (i < 0) return;
            var layers = snapshot(c.selectedLayers);
            if (!layers.length) { say("Ch\u1ecdn \u00edt nh\u1ea5t 1 layer \u0111\u1ec3 d\u00e1n."); return; }
            var r = applyPreset(c, layers, presets[i], ckKeep.value);
            say("\u0110\u00e3 d\u00e1n v\u00e0o " + r.done + " layer." + (r.failed.length ? " Kh\u00f4ng ghi \u0111\u01b0\u1ee3c: " + shortList(r.failed) : ""));
        }
        btnApply.onClick = safe(doApply);
        list.onDoubleClick = safe(doApply);

        function doDelete() {
            var i = selectedIndex(); if (i < 0) return;
            if (!confirm("Xo\u00e1 preset \"" + presets[i].name + "\"?")) return;
            presets.splice(i, 1);
            dirty = true;
            refreshList(Math.min(i, presets.length - 1));
            say("\u0110\u00e3 xo\u00e1 preset.");
        }
        btnDel.onClick = safe(doDelete);
        list.addEventListener("keydown", function (ev) {
            if ((ev.keyName === "Delete") && ev.shiftKey) {
                try { ev.preventDefault(); } catch (e) {}
                safe(doDelete)();
            }
        });

        btnRename.onClick = safe(function () {
            var i = selectedIndex(); if (i < 0) return;
            var n = prompt("T\u00ean m\u1edbi:", presets[i].name, "Flower Animator");
            if (!n) return;
            presets[i].name = n;
            dirty = true;
            refreshList(i);
        });

        btnClear.onClick = safe(function () {
            if (!presets.length) { say("Danh s\u00e1ch \u0111ang tr\u1ed1ng."); return; }
            if (!confirm("Xo\u00e1 to\u00e0n b\u1ed9 " + presets.length + " preset kh\u1ecfi danh s\u00e1ch?")) return;
            presets = [];
            dirty = true;
            refreshList(-1);
            say("\u0110\u00e3 xo\u00e1 danh s\u00e1ch (file \u0111\u00e3 l\u01b0u v\u1eabn c\u00f2n cho t\u1edbi khi b\u1ea5m L\u01b0u).");
        });

        function exportAs() {
            var f = File.saveDialog("L\u01b0u preset", "JSON:*.json");
            if (!f) return;
            if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
            writePresets(f, presets);
            dirty = false;
            say("\u0110\u00e3 l\u01b0u: " + f.displayName);
        }
        btnExport.onClick = safe(function () {
            if (!presets.length) { say("Ch\u01b0a c\u00f3 preset \u0111\u1ec3 xu\u1ea5t."); return; }
            exportAs();
        });

        btnSave.onClick = safe(function () {
            var f = projectPresetFile();
            if (!f) {
                if (!presets.length) { say("Ch\u01b0a c\u00f3 preset \u0111\u1ec3 l\u01b0u."); return; }
                say("Project ch\u01b0a l\u01b0u, h\u00e3y ch\u1ecdn n\u01a1i l\u01b0u preset.");
                exportAs();
                return;
            }
            if (!presets.length && !f.exists) { say("Ch\u01b0a c\u00f3 preset \u0111\u1ec3 l\u01b0u."); return; }
            if (!presets.length && !confirm("Danh s\u00e1ch tr\u1ed1ng. Ghi \u0111\u00e8 file preset c\u1ee7a project b\u1eb1ng danh s\u00e1ch tr\u1ed1ng?")) return;
            writePresets(f, presets);
            dirty = false;
            say("\u0110\u00e3 l\u01b0u c\u1ea1nh project: " + f.displayName);
        });

        btnLoad.onClick = safe(function () {
            var f = projectPresetFile();
            if (!f || !f.exists) { say("Project n\u00e0y ch\u01b0a c\u00f3 file preset. D\u00f9ng Nh\u1eadp\u2026 \u0111\u1ec3 ch\u1ecdn file."); return; }
            if (dirty && presets.length && !confirm("Danh s\u00e1ch c\u00f3 thay \u0111\u1ed5i ch\u01b0a l\u01b0u. V\u1eabn n\u1ea1p l\u1ea1i t\u1eeb file?")) return;
            presets = readPresets(f);
            dirty = false;
            refreshList(0);
            say("\u0110\u00e3 n\u1ea1p " + presets.length + " preset.");
        });

        btnImport.onClick = safe(function () {
            var f = File.openDialog("Ch\u1ecdn file preset", "JSON:*.json", false);
            if (!f) return;
            var add = readPresets(f), first = presets.length;
            presets = presets.concat(add);
            if (add.length) dirty = true;
            refreshList(first);
            say("\u0110\u00e3 th\u00eam " + add.length + " preset.");
        });

        btnRefresh.onClick = safe(function () { refreshLayers(); say("\u0110\u00e3 l\u00e0m m\u1edbi danh s\u00e1ch layer."); });

        btnAnim.onClick = safe(function () {
            var c = activeComp(); if (!c) return;
            var layers = snapshot(c.selectedLayers), n = parseInt(edFrames.text, 10), tpl = null, i;
            if ((layers.length < 2) || (layers.length % 2 !== 0)) { say("Ch\u1ecdn theo c\u1eb7p hoa \u2192 \u00f4 (s\u1ed1 layer ph\u1ea3i ch\u1eb5n)."); return; }
            if (isNaN(n) || (n < 1)) { say("S\u1ed1 frame kh\u00f4ng h\u1ee3p l\u1ec7."); return; }
            for (i = 0; i < layers.length; i++) {
                if (!layers[i].property(M.XFORM).property(M.SCALE)) { say("Layer \"" + layers[i].name + "\" kh\u00f4ng d\u00f9ng \u0111\u01b0\u1ee3c."); return; }
            }
            if (ddTpl.selection && (ddTpl.selection.index > 0)) {
                tpl = tplLayers[ddTpl.selection.index - 1];
                var valid = false;
                try { valid = (tpl.containingComp.id === c.id); } catch (e) { valid = false; }
                if (!valid) { refreshLayers(); say("Layer m\u1eabu kh\u00f4ng c\u00f2n trong comp n\u00e0y, h\u00e3y ch\u1ecdn l\u1ea1i."); return; }
            }
            var r = animatePairs(c, layers, n, ddEase.selection ? ddEase.selection.index : 3, tpl,
                                 { scale: tScale.on, rot: tRot.on, opa: tOpa.on });
            refreshLayers();
            say("\u0110\u00e3 animate " + r.done + " c\u1eb7p." + (r.failed.length ? " Kh\u00f4ng ghi \u0111\u01b0\u1ee3c: " + shortList(r.failed) : ""));
        });

        btnPick.onClick = safe(function () {
            var f = File.openDialog("Ch\u1ecdn Animation Preset", "Animation Preset:*.ffx", false);
            if (!f) return;
            ffxFile = f;
            txFfx.text = f.displayName;
            txFfx.helpTip = f.fsName;
        });

        btnFfx.onClick = safe(function () {
            var c = activeComp(); if (!c) return;
            if (!ffxFile || !ffxFile.exists) { say("Ch\u01b0a ch\u1ecdn file .ffx h\u1ee3p l\u1ec7."); return; }
            var layers = snapshot(c.selectedLayers), bad = [], i;
            if (!layers.length) { say("Ch\u1ecdn c\u00e1c layer c\u1ea7n \u00e1p preset."); return; }
            app.beginUndoGroup("Flower Animator: \u00e1p .ffx");
            try {
                for (i = 0; i < layers.length; i++) {
                    // applyPreset tac dong len moi layer dang chon, nen chi chon tung layer mot
                    try { selectOnly(c, layers[i]); layers[i].applyPreset(ffxFile); }
                    catch (e) { bad.push(layers[i].name); }
                }
                restoreSelection(c, layers);
            } finally {
                app.endUndoGroup();
            }
            say("\u0110\u00e3 \u00e1p cho " + (layers.length - bad.length) + " layer." + (bad.length ? " L\u1ed7i: " + shortList(bad) : ""));
        });

        ckAuto.onClick = function () { saveSetting("autoUpdate", ckAuto.value ? "1" : "0"); };

        // Doi id de ban cu con gan tren cung panel khong phan ung nua
        var myId = ((typeof G.FlowerAnimatorId === "number") ? G.FlowerAnimatorId : 0) + 1;
        G.FlowerAnimatorId = myId;

        function doUpdate() {
            say("\u0110ang ki\u1ec3m tra b\u1ea3n m\u1edbi\u2026");
            var r = checkUpdate();
            if (r.status !== "error") saveSetting("lastCheck", (new Date()).getTime());
            say(r.msg);
            if (r.status !== "updated") return;
            // Khoi dong lai tu ban moi, mang theo danh sach preset ke ca khi chua luu
            var keep = { presets: toJSON(presets), dirty: dirty };
            if (win instanceof Panel) clearPanel(win); else win.close();
            if (!runCached(thisObj, keep)) buildUI(thisObj, keep);
        }
        btnUpdate.onClick = safe(doUpdate);

        // Khong dung tac vu hen gio: chi kiem tra khi chuot vao panel, toi da 1 lan/ngay
        var asked = false;
        try {
            win.addEventListener("mouseover", function () {
                if (asked || (G.FlowerAnimatorId !== myId) || !ckAuto.value) return;
                asked = true;
                if ((new Date()).getTime() - Number(getSetting("lastCheck", "0")) > 86400000) safe(doUpdate)();
            });
        } catch (eHover) {}

        // ------------------------------------------------------------------
        // 13. KHOI DONG
        // ------------------------------------------------------------------
        try { refreshLayers(); } catch (eTpl) {}
        try {
            var auto = projectPresetFile();
            if (state && state.presets) {
                presets = fromJSON(state.presets);
                dirty = !!state.dirty;
                refreshList(0);
                say("\u0110\u00e3 c\u1eadp nh\u1eadt l\u00ean v" + VERSION + ".");
            } else if (auto && auto.exists) {
                presets = readPresets(auto);
                refreshList(0);
                say("\u0110\u00e3 t\u1ef1 n\u1ea1p " + presets.length + " preset c\u1ee7a project.");
            }
        } catch (eAuto) { say("Kh\u00f4ng \u0111\u1ecdc \u0111\u01b0\u1ee3c file preset c\u1ee7a project: " + eAuto.message); }

        win.onResizing = win.onResize = function () { this.layout.resize(); };
        if (win instanceof Window) {
            win.center();
            win.show();
        } else {
            win.layout.layout(true);
            win.layout.resize();
        }
    }

    if (G.FlowerAnimatorHost) {               // duoc mot ban cu hon goi chay
        buildUI(G.FlowerAnimatorHost.host, G.FlowerAnimatorHost.state);
    } else if (!runCached(thisObj, null)) {
        buildUI(thisObj, null);
    }

})(this);
// END_OF_FLOWER_ANIMATOR
