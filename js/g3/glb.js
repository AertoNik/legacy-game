/* LEGACY — GLB reader for the character pack.
   Builds the same object graph as Three.js r159 GLTFLoader (examples/jsm/loaders/GLTFLoader.js) for the glTF 2.0 subset
   the pack uses, on top of the single local Three.js r159 instance (window.THREE). No second copy of Three.js, no CDN.
   Replicated r159 behaviour: sanitized unique node names (PropertyBinding.sanitizeNodeName + "_N" suffixes, same order),
   joints as Bone, skins as Skeleton(bones, inverseBindMatrices) bound with an identity bind matrix, SkinnedMesh with
   normalizeSkinWeights(), multi-primitive meshes as a Group of meshes, MeshStandardMaterial from pbrMetallicRoughness
   (linear colour factors, sRGB base-colour map, flipY = false, glTF sampler filters/wrapping, doubleSided, alphaMode),
   animation tracks "<nodeName>.position|quaternion|scale" with STEP -> InterpolateDiscrete, LINEAR -> InterpolateLinear,
   result { scene, scenes, animations, asset, userData }.
   Alpha 2.2: morph targets (POSITION/NORMAL targets -> geometry.morphAttributes with morphTargetsRelative = true,
   mesh.weights -> morphTargetInfluences, extras.targetNames -> morphTargetDictionary, bounds grown by the largest
   displacement) and sparse accessors (zero-filled or copied base + indexed values), as GLTFLoader r159 does.
   Anything else outside the subset (extensions, cubic-spline, cameras, morph-weight animation) is rejected with an
   explicit error instead of being rendered wrongly; the character system then keeps the previous look or the fallback. */
'use strict';
L.GLB = (function () {
  const GLB = { stats: { files: 0, bytes: 0, ms: 0, textures: 0, failed: 0 } };
  const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const ATTR = { POSITION: 'position', NORMAL: 'normal', TANGENT: 'tangent', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1', TEXCOORD_2: 'uv2', TEXCOORD_3: 'uv3', COLOR_0: 'color', WEIGHTS_0: 'skinWeight', JOINTS_0: 'skinIndex' };
  const PATH = { translation: 'position', rotation: 'quaternion', scale: 'scale' };
  const SUPPORTED_EXT = new Set([]);

  function fail(msg) { const e = new Error('[GLB] ' + msg); e.glb = true; return e; }

  /** fetch + parse; `url` relative to the page */
  GLB.load = function (url, opts) {
    opts = opts || {};
    const t0 = performance.now();
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeout || 30000) : 0;
    return fetch(url, ctl ? { signal: ctl.signal } : undefined).then((r) => {
      if (!r.ok) throw fail('HTTP ' + r.status + ' for ' + url);
      return r.arrayBuffer();
    }).then((buf) => {
      clearTimeout(timer);
      return GLB.parse(buf, url).then((res) => {
        GLB.stats.files++; GLB.stats.bytes += buf.byteLength; GLB.stats.ms += performance.now() - t0;
        return res;
      });
    }).catch((e) => { clearTimeout(timer); GLB.stats.failed++; throw e.glb ? e : fail((e && e.name === 'AbortError' ? 'timeout ' : '') + url + ': ' + (e && e.message)); });
  };
  /** object accepted by the Codex asset loader (it calls gltfLoader.loadAsync(url)); one parse per URL, shared by every
      instance (geometry and textures are immutable and marked userData.shared; materials and skeletons are cloned per instance) */
  const cache = new Map();
  GLB.cached = (url) => cache.get(new URL(url, document.baseURI).href) || null;
  GLB.loader = {
    loadAsync(url) {
      const key = new URL(url, document.baseURI).href;
      if (!cache.has(key)) cache.set(key, GLB.load(key).catch((e) => { cache.delete(key); throw e; }));
      return cache.get(key);
    }
  };
  GLB.cacheSize = () => cache.size;

  GLB.parse = function (buf, url) {
    const T = window.THREE;
    let json = null, bin = null;
    try {
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546C67) throw fail('not a binary glTF: ' + url);
      if (dv.getUint32(4, true) !== 2) throw fail('unsupported glTF container version in ' + url);
      let off = 12;
      while (off + 8 <= buf.byteLength) {
        const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
        off += 8;
        if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off, len)));
        else if (type === 0x004E4942) bin = { buf, off, len };
        off += len;
      }
    } catch (e) { return Promise.reject(e.glb ? e : fail('corrupt file ' + url + ': ' + e.message)); }
    if (!json) return Promise.reject(fail('no JSON chunk in ' + url));
    if (!json.asset || String(json.asset.version).charAt(0) !== '2') return Promise.reject(fail('glTF 2.x required: ' + url));
    const req = (json.extensionsRequired || []).filter((x) => !SUPPORTED_EXT.has(x));
    if (req.length) return Promise.reject(fail('required extensions not supported: ' + req.join(', ')));
    try { return build(T, json, bin, url); } catch (e) { return Promise.reject(e.glb ? e : fail(url + ': ' + e.message)); }
  };

  function build(T, json, bin, url) {
    /* ---- buffers / accessors ---- */
    const views = [];
    function bufferView(i) {
      if (views[i]) return views[i];
      const bv = json.bufferViews[i];
      if ((bv.buffer | 0) !== 0 || !bin) throw fail('external buffers are not supported (' + url + ')');
      if (bv.byteStride) throw fail('interleaved buffer views are not supported (' + url + ')');
      const start = bin.off + (bv.byteOffset || 0);
      views[i] = bin.buf.slice(start, start + bv.byteLength);   // per-view copy, as GLTFLoader.loadBufferView
      return views[i];
    }
    const accCache = [];
    function accessor(i) {
      if (accCache[i]) return accCache[i];
      const a = json.accessors[i];
      const C = COMP[a.componentType], n = SIZE[a.type];
      if (!C || !n) throw fail('bad accessor ' + i + ' in ' + url);
      let arr;
      if (a.bufferView === undefined) arr = new C(a.count * n);
      else arr = new C(bufferView(a.bufferView), a.byteOffset || 0, a.count * n);
      if (a.sparse) {                           // GLTFLoader.loadAccessor: copy (or zeros), then write the sparse values
        const sp = a.sparse, IC = COMP[sp.indices.componentType];
        if (!IC) throw fail('bad sparse indices in accessor ' + i + ' (' + url + ')');
        const idx = new IC(bufferView(sp.indices.bufferView), sp.indices.byteOffset || 0, sp.count);
        const val = new C(bufferView(sp.values.bufferView), sp.values.byteOffset || 0, sp.count * n);
        if (a.bufferView !== undefined) arr = arr.slice();
        for (let k = 0; k < sp.count; k++) for (let c = 0; c < n; c++) arr[idx[k] * n + c] = val[k * n + c];
      }
      const attr = new T.BufferAttribute(arr, n, a.normalized === true);
      accCache[i] = attr;
      return attr;
    }

    /* ---- names: same order of createUniqueName() calls as GLTFLoader r159 ---- */
    const used = {};
    function uniq(name) {
      const s = T.PropertyBinding.sanitizeNodeName(name || '');
      if (s in used) return s + '_' + (++used[s]);
      used[s] = 0; return s;
    }
    const nodes = json.nodes || [], meshes = json.meshes || [], skins = json.skins || [];
    const isBone = new Set(), skinnedMesh = new Set();
    skins.forEach((s) => s.joints.forEach((j) => isBone.add(j)));
    nodes.forEach((n) => { if (n.skin !== undefined && n.mesh !== undefined) skinnedMesh.add(n.mesh); });
    if (nodes.some((n) => n.camera !== undefined)) console.warn('[GLB] cameras ignored in', url);
    const sceneDef = (json.scenes || [])[json.scene || 0];
    if (!sceneDef) throw fail('no scene in ' + url);
    const sceneName = sceneDef.name ? uniq(sceneDef.name) : '';
    const nodeName = [], named = new Set(), order = [];
    function nameNode(i) {
      if (named.has(i)) return; named.add(i);
      nodeName[i] = nodes[i].name ? uniq(nodes[i].name) : '';
      order.push(i);
    }
    const visited = new Set();
    function visit(i) {                       // loadNode(): shallow node, then children, then skin joints
      if (visited.has(i)) return; visited.add(i);
      nameNode(i);
      (nodes[i].children || []).forEach(visit);
      if (nodes[i].skin !== undefined) skins[nodes[i].skin].joints.forEach(nameNode);
    }
    (sceneDef.nodes || []).forEach(visit);
    (json.animations || []).forEach((an) => an.channels.forEach((ch) => { if (ch.target.node !== undefined) visit(ch.target.node); }));

    /* ---- textures / materials ---- */
    const texPending = [];
    const texCache = [];
    function texture(i) {
      if (texCache[i]) return texCache[i];
      const td = json.textures[i];
      const src = json.images[td.source];
      if (src.bufferView === undefined) throw fail('external images are not supported (' + url + ')');
      const tex = new T.Texture();
      tex.flipY = false;
      tex.name = td.name || src.name || '';
      const sm = td.sampler !== undefined ? json.samplers[td.sampler] : {};
      tex.magFilter = FILTER(T, sm.magFilter) || T.LinearFilter;
      tex.minFilter = FILTER(T, sm.minFilter) || T.LinearMipmapLinearFilter;
      tex.wrapS = WRAP(T, sm.wrapS) || T.RepeatWrapping;
      tex.wrapT = WRAP(T, sm.wrapT) || T.RepeatWrapping;
      tex.userData.shared = true;               // owned by the asset cache, never disposed with an instance
      const blob = new Blob([bufferView(src.bufferView)], { type: src.mimeType || 'image/png' });
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      const p = new Promise((res, rej) => {
        img.onload = () => { URL.revokeObjectURL(objUrl); tex.image = img; tex.needsUpdate = true; GLB.stats.textures++; res(tex); };
        img.onerror = () => { URL.revokeObjectURL(objUrl); rej(fail('image decode failed (' + tex.name + ') in ' + url)); };
      });
      img.src = objUrl;
      texPending.push(p);
      texCache[i] = tex;
      return tex;
    }
    const matCache = [];
    function material(i) {
      if (i === undefined) {
        if (!matCache.default) matCache.default = new T.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0x000000, metalness: 1, roughness: 1, transparent: false, depthTest: true, side: T.FrontSide });
        return matCache.default;
      }
      if (matCache[i]) return matCache[i];
      const md = json.materials[i];
      if (md.extensions && Object.keys(md.extensions).length) console.warn('[GLB] material extensions ignored:', Object.keys(md.extensions), url);
      const pbr = md.pbrMetallicRoughness || {};
      const p = { color: new T.Color(1, 1, 1), opacity: 1 };
      if (Array.isArray(pbr.baseColorFactor)) { const a = pbr.baseColorFactor; p.color.setRGB(a[0], a[1], a[2], T.LinearSRGBColorSpace); p.opacity = a[3]; }
      if (pbr.baseColorTexture !== undefined) { p.map = texture(pbr.baseColorTexture.index); p.map.colorSpace = T.SRGBColorSpace; chan(p.map, pbr.baseColorTexture); }
      p.metalness = pbr.metallicFactor !== undefined ? pbr.metallicFactor : 1.0;
      p.roughness = pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 1.0;
      if (pbr.metallicRoughnessTexture !== undefined) { const t = texture(pbr.metallicRoughnessTexture.index); p.metalnessMap = t; p.roughnessMap = t; chan(t, pbr.metallicRoughnessTexture); }
      if (md.doubleSided === true) p.side = T.DoubleSide;
      const alpha = md.alphaMode || 'OPAQUE';
      if (alpha === 'BLEND') { p.transparent = true; p.depthWrite = false; }
      else { p.transparent = false; if (alpha === 'MASK') p.alphaTest = md.alphaCutoff !== undefined ? md.alphaCutoff : 0.5; }
      if (md.normalTexture !== undefined) {
        p.normalMap = texture(md.normalTexture.index); chan(p.normalMap, md.normalTexture);
        p.normalScale = new T.Vector2(1, 1);
        if (md.normalTexture.scale !== undefined) p.normalScale.set(md.normalTexture.scale, md.normalTexture.scale);
      }
      if (md.occlusionTexture !== undefined) { p.aoMap = texture(md.occlusionTexture.index); chan(p.aoMap, md.occlusionTexture); if (md.occlusionTexture.strength !== undefined) p.aoMapIntensity = md.occlusionTexture.strength; }
      if (md.emissiveFactor !== undefined) p.emissive = new T.Color().setRGB(md.emissiveFactor[0], md.emissiveFactor[1], md.emissiveFactor[2], T.LinearSRGBColorSpace);
      if (md.emissiveTexture !== undefined) { p.emissiveMap = texture(md.emissiveTexture.index); p.emissiveMap.colorSpace = T.SRGBColorSpace; chan(p.emissiveMap, md.emissiveTexture); }
      const m = new T.MeshStandardMaterial(p);
      if (md.name) m.name = md.name;
      extras(m, md);
      matCache[i] = m;
      return m;
    }
    function chan(t, def) { if (def.texCoord !== undefined && def.texCoord > 0) t.channel = def.texCoord; }
    // GLTFLoader.assignFinalMaterial(): one cached clone per material when the mesh has no tangents
    const finalCache = new Map();
    function finalMaterial(mat, geo) {
      const derivTan = geo.attributes.tangent === undefined, vcol = geo.attributes.color !== undefined, flat = geo.attributes.normal === undefined;
      if (!derivTan && !vcol && !flat) return mat;
      const key = mat.uuid + (derivTan ? ':dt' : '') + (vcol ? ':vc' : '') + (flat ? ':fs' : '');
      let m = finalCache.get(key);
      if (!m) {
        m = mat.clone();
        if (vcol) m.vertexColors = true;
        if (flat) m.flatShading = true;
        if (derivTan && m.normalScale) m.normalScale.y *= -1;
        finalCache.set(key, m);
      }
      return m;
    }

    /* ---- geometry ---- */
    const geoCache = new Map();
    function geometry(prim) {
      const key = JSON.stringify([prim.indices, prim.attributes, prim.mode, prim.targets]);
      if (geoCache.has(key)) return geoCache.get(key);
      const g = new T.BufferGeometry();
      for (const k in prim.attributes) {
        const name = ATTR[k] || k.toLowerCase();
        if (name in g.attributes) continue;
        g.setAttribute(name, accessor(prim.attributes[k]));
      }
      if (prim.indices !== undefined) g.setIndex(accessor(prim.indices));
      if (prim.targets) {                       // GLTFLoader.addMorphTargets (relative targets)
        const hasPos = prim.targets.some((t) => t.POSITION !== undefined), hasNor = prim.targets.some((t) => t.NORMAL !== undefined);
        if (hasPos) g.morphAttributes.position = prim.targets.map((t) => t.POSITION !== undefined ? accessor(t.POSITION) : g.attributes.position);
        if (hasNor) g.morphAttributes.normal = prim.targets.map((t) => t.NORMAL !== undefined ? accessor(t.NORMAL) : g.attributes.normal);
        g.morphTargetsRelative = true;
      }
      // bounds from accessor min/max (GLTFLoader.computeBounds), grown by the largest morph displacement
      const pa = json.accessors[prim.attributes.POSITION];
      if (pa && pa.min && pa.max) {
        const box = new T.Box3(new T.Vector3().fromArray(pa.min), new T.Vector3().fromArray(pa.max));
        if (prim.targets) {
          const mv = new T.Vector3(), v = new T.Vector3();
          prim.targets.forEach((t) => {
            const ta = t.POSITION !== undefined ? json.accessors[t.POSITION] : null;
            if (ta && ta.min && ta.max) { v.set(Math.max(Math.abs(ta.min[0]), Math.abs(ta.max[0])), Math.max(Math.abs(ta.min[1]), Math.abs(ta.max[1])), Math.max(Math.abs(ta.min[2]), Math.abs(ta.max[2]))); mv.max(v); }
          });
          box.expandByVector(mv);
        }
        g.boundingBox = box;
        const sph = new T.Sphere(); box.getCenter(sph.center); sph.radius = box.min.distanceTo(box.max) / 2;
        g.boundingSphere = sph;
      }
      extras(g, prim);
      g.userData.shared = true;                 // owned by the asset cache
      geoCache.set(key, g);
      return g;
    }

    /* ---- meshes ---- */
    const meshObj = [], meshRefs = [];
    function mesh(i) {
      if (meshObj[i]) {                         // GLTFLoader._getNodeRef: a reused mesh is cloned
        meshRefs[i] = (meshRefs[i] || 0) + 1;
        const c = meshObj[i].clone(); c.name += '_instance_' + meshRefs[i]; return c;
      }
      const md = meshes[i];
      const list = md.primitives.map((prim) => {
        const mode = prim.mode === undefined ? 4 : prim.mode;
        if (mode !== 4) throw fail('only triangle lists are supported (' + url + ')');
        const g = geometry(prim);
        let o;
        if (skinnedMesh.has(i)) { o = new T.SkinnedMesh(g, material(prim.material)); o.normalizeSkinWeights(); }
        else o = new T.Mesh(g, material(prim.material));
        o.name = uniq(md.name || ('mesh_' + i));
        extras(o, md);
        o.material = finalMaterial(o.material, g);
        if (Object.keys(g.morphAttributes).length > 0) {   // GLTFLoader updateMorphTargets()
          o.updateMorphTargets();
          if (md.weights !== undefined) for (let k = 0; k < md.weights.length; k++) o.morphTargetInfluences[k] = md.weights[k];
          if (md.extras && Array.isArray(md.extras.targetNames)) {
            const names = md.extras.targetNames;
            if (o.morphTargetInfluences.length === names.length) { o.morphTargetDictionary = {}; names.forEach((nm, k) => { o.morphTargetDictionary[nm] = k; }); }
            else console.warn('[GLB] targetNames length does not match the morph targets in', url);
          }
        }
        return o;
      });
      let out;
      if (list.length === 1) out = list[0];
      else { out = new T.Group(); list.forEach((m) => out.add(m)); }
      meshObj[i] = out;
      return out;
    }

    /* ---- nodes ---- */
    const obj = [];
    function makeNode(i) {
      const nd = nodes[i];
      const parts = [];
      if (nd.mesh !== undefined) parts.push(mesh(nd.mesh));
      let o;
      if (isBone.has(i)) o = new T.Bone();
      else if (parts.length > 1) o = new T.Group();
      else if (parts.length === 1) o = parts[0];
      else o = new T.Object3D();
      if (o !== parts[0]) parts.forEach((p) => o.add(p));
      if (nd.name) { o.userData.name = nd.name; o.name = nodeName[i]; }
      extras(o, nd);
      if (nd.matrix !== undefined) { const m = new T.Matrix4(); m.fromArray(nd.matrix); o.applyMatrix4(m); }
      else {
        if (nd.translation) o.position.fromArray(nd.translation);
        if (nd.rotation) o.quaternion.fromArray(nd.rotation);
        if (nd.scale) o.scale.fromArray(nd.scale);
      }
      obj[i] = o;
      return o;
    }
    // meshes get their names after every node (they resolve asynchronously in GLTFLoader)
    order.forEach((i) => makeNode(i));
    for (let i = 0; i < nodes.length; i++) if (!obj[i] && visited.has(i)) makeNode(i);
    const skel = [];
    function skeleton(si) {
      if (skel[si]) return skel[si];
      const sd = skins[si];
      const ibm = sd.inverseBindMatrices !== undefined ? accessor(sd.inverseBindMatrices).array : null;
      const bones = [], inv = [];
      sd.joints.forEach((j, k) => {
        const b = obj[j];
        if (!b) { console.warn('[GLB] joint not found', j, url); return; }
        bones.push(b);
        const m = new T.Matrix4(); if (ibm) m.fromArray(ibm, k * 16); inv.push(m);
      });
      skel[si] = new T.Skeleton(bones, inv);
      return skel[si];
    }
    const identity = new T.Matrix4();
    function link(i) {
      const o = obj[i], nd = nodes[i];
      if (nd.skin !== undefined) {
        const s = skeleton(nd.skin);
        o.traverse((m) => { if (m.isSkinnedMesh) m.bind(s, identity); });   // before children are attached, as loadNode()
      }
      (nd.children || []).forEach((c) => { o.add(obj[c]); link(c); });
    }
    const scene = new T.Group();
    if (sceneName) scene.name = sceneName;
    extras(scene, sceneDef);
    (sceneDef.nodes || []).forEach((i) => { link(i); scene.add(obj[i]); });

    /* ---- animations ---- */
    const animations = (json.animations || []).map((an, ai) => {
      const tracks = [];
      an.channels.forEach((ch) => {
        const tg = ch.target;
        if (tg.node === undefined) return;
        const node = obj[tg.node];
        if (!node) return;
        if (tg.path === 'weights') throw fail('morph-target animation is not supported (' + url + ')');
        const sm = an.samplers[ch.sampler];
        if (sm.interpolation === 'CUBICSPLINE') throw fail('cubic-spline animation is not supported (' + url + ')');
        node.updateMatrix();
        const input = accessor(sm.input), output = accessor(sm.output);
        let values = output.array;
        if (output.normalized) {
          const sc = getNormalizedComponentScale(values.constructor);
          const f = new Float32Array(values.length); for (let k = 0; k < values.length; k++) f[k] = values[k] * sc; values = f;
        }
        const Track = tg.path === 'rotation' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
        const interp = sm.interpolation === 'STEP' ? T.InterpolateDiscrete : T.InterpolateLinear;
        tracks.push(new Track((node.name ? node.name : node.uuid) + '.' + PATH[tg.path], input.array, values, interp));
      });
      return new T.AnimationClip(an.name ? an.name : 'animation_' + ai, undefined, tracks);
    });

    return Promise.all(texPending).then(() => {
      scene.updateMatrixWorld();
      const res = { scene, scenes: [scene], animations, cameras: [], asset: json.asset, parser: null, userData: {} };
      extras(res, json);
      return res;
    });
  }
  function extras(o, def) { if (def && def.extras && typeof def.extras === 'object') Object.assign(o.userData, def.extras); }
  function FILTER(T, v) { return { 9728: T.NearestFilter, 9729: T.LinearFilter, 9984: T.NearestMipmapNearestFilter, 9985: T.LinearMipmapNearestFilter, 9986: T.NearestMipmapLinearFilter, 9987: T.LinearMipmapLinearFilter }[v]; }
  function WRAP(T, v) { return { 33071: T.ClampToEdgeWrapping, 33648: T.MirroredRepeatWrapping, 10497: T.RepeatWrapping }[v]; }
  function getNormalizedComponentScale(C) {
    switch (C) { case Int8Array: return 1 / 127; case Uint8Array: return 1 / 255; case Int16Array: return 1 / 32767; case Uint16Array: return 1 / 65535; default: return 1; }
  }
  return GLB;
})();
