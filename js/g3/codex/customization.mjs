import { cloneCharacter, cloneMaterials, createAssetLoader } from "./asset_loader.mjs";

export function createLegacyLibrary({ THREE, gltfLoader, manifest, baseURL = new URL("../", import.meta.url) }) {
  const assets = new Map(manifest.assets.map((a) => [a.id, a]));
  const loader = createAssetLoader(gltfLoader, baseURL);

  async function createCharacter(gender, defaults = manifest.defaults?.[gender]) {
    const base = assets.get(gender);
    if (base?.category !== "Base") throw new Error(`Unknown character ${gender}.`);
    const model = await loader.load(base);
    const root = cloneCharacter(THREE, model.scene);
    const bones = new Map();
    root.traverse((n) => {
      if (n.isSkinnedMesh) n.skeleton.bones.forEach((bone, i) => bones.set(bone.name, {
        node: bone, inverse: n.skeleton.boneInverses[i],
      }));
    });
    for (const name of Object.values(base.masks).flat()) root.getObjectByName(name).visible = false;

    const worn = new Map();
    const colors = new Map();
    let task = Promise.resolve();
    let presetName = "original";
    function enqueue(fn) {
      const result = task.then(fn);
      task = result.catch(() => {});
      return result;
    }
    function lookup(id, category) {
      const value = assets.get(id);
      if (!value || !value.baseModels.includes(gender) || (category && value.category !== category)) {
        throw new Error(`Asset ${id} is incompatible with ${gender}.`);
      }
      return value;
    }
    function boneFor(name) {
      const target = bones.get(name) ?? bones.get(THREE.PropertyBinding.sanitizeNodeName(name));
      if (!target) throw new Error(`Unknown bind joint ${name}.`);
      return target;
    }
    async function prepare(id, category, slotFilter = null) {
      const item = lookup(id, category);
      const file = await loader.load(item);
      const group = new THREE.Group();
      group.name = `LEGACY_${id}`;
      group.userData.assetId = id;
      const localMaterials = new Map();
      const remapped = new Map();
      for (const name of item.meshNames) {
        if (slotFilter && item.nodeSlots?.[name] !== slotFilter) continue;
        const node = file.scene.getObjectByName(name);
        if (!node) throw new Error(`Missing mesh ${name} in ${id}.`);
        const part = node.clone(true);
        part.traverse((mesh) => {
          if (!mesh.isMesh) return;
          cloneMaterials(mesh, localMaterials);
          if (!mesh.isSkinnedMesh) return;
          const source = mesh.skeleton;
          if (!remapped.has(source)) {
            const joints = source.bones.map((bone, index) => {
              const target = boneFor(bone.name);
              const inverse = source.boneInverses[index];
              if (inverse.elements.some((x, i) => Math.abs(x - target.inverse.elements[i]) > 0.001)) {
                throw new Error(`Bind pose mismatch for ${id}/${bone.name}.`);
              }
              return target.node;
            });
            remapped.set(source, new THREE.Skeleton(joints, source.boneInverses.map((m) => m.clone())));
          }
          mesh.bind(remapped.get(source), mesh.bindMatrix.clone());
          mesh.frustumCulled = false;
        });
        group.add(part);
      }
      if (!group.children.length) throw new Error(`Asset ${id} has no meshes for ${slotFilter}.`);
      const socket = item.rigidBone ? boneFor(item.rigidBone) : null;
      if (socket) {
        group.matrixAutoUpdate = false;
        group.matrix.copy(socket.inverse);
      }
      return { id, item, group, parent: socket ? socket.node : root, materials: [...localMaterials.values()] };
    }
    function detach(slot) {
      const old = worn.get(slot);
      if (!old) return;
      old.group.removeFromParent();
      for (const material of old.materials) material.dispose();
      const skins = new Set();
      old.group.traverse((mesh) => { if (mesh.isSkinnedMesh) skins.add(mesh.skeleton); });
      for (const skeleton of skins) skeleton.dispose();
      worn.delete(slot);
      for (const [key, entry] of colors) if (entry.assetId === old.id) colors.delete(key);
    }
    function use(slot, entry) {
      detach(slot);
      entry.parent.add(entry.group);
      worn.set(slot, entry);
    }
    function updateMask() {
      const outfit = worn.get("outfit");
      const item = outfit?.item;
      const replaced = new Set([...worn.keys()].filter((key) => key.startsWith("garment:"))
        .map((key) => key.split(":")[1]));
      if (outfit) for (const node of outfit.group.children) {
        node.visible = !replaced.has(item.nodeSlots?.[node.name]);
      }
      const show = worn.get("garment:outerwear")?.item.armMask
        ?? worn.get("garment:upper")?.item.armMask ?? item?.armMask ?? "short";
      for (const [mask, nodes] of Object.entries(base.masks)) {
        for (const name of nodes) root.getObjectByName(name).visible = mask === show;
      }
      const hideTights = worn.get("garment:lower")?.item.hideTights ?? item?.hideTights;
      for (const name of base.tights ?? []) root.getObjectByName(name).visible = !hideTights;
    }
    function paint(entry, palette = {}) {
      for (const m of entry.materials) {
        if (m.color && Object.hasOwn(palette, m.name)) m.color.set(palette[m.name]);
      }
    }
    function compatibleAccessory(item, selected) {
      const outfit = selected.get("outfit")?.item;
      const hair = selected.get("hair")?.id;
      if (item.allowedHair?.length && hair && !item.allowedHair.includes(hair)) {
        throw new Error(`${item.id} requires one of ${item.allowedHair.join(", ")}.`);
      }
      if (item.allowedOutfits?.length && outfit && !item.allowedOutfits.includes(outfit.id)) {
        throw new Error(`${item.id} is not fitted to ${outfit.id}.`);
      }
    }
    async function dress(outfitId, preset = "original") {
      const outfit = lookup(outfitId, "Full Outfit");
      if (!Object.hasOwn(outfit.presets, preset)) throw new Error(`Unknown palette ${preset}.`);
      const [clothes, footwear] = await Promise.all([
        prepare(outfitId, "Full Outfit"), prepare(outfit.footwear, "Footwear"),
      ]);
      const candidate = new Map(worn);
      candidate.set("outfit", clothes);
      for (const [slot, entry] of worn) {
        if (!slot.startsWith("accessory:")) continue;
        try { compatibleAccessory(entry.item, candidate); } catch { detach(slot); }
      }
      paint(clothes, outfit.presets[preset]);
      paint(footwear, footwear.item.presets?.[preset]);
      for (const slot of [...worn.keys()]) if (slot.startsWith("garment:")) detach(slot);
      use("outfit", clothes);
      use("footwear", footwear);
      presetName = preset;
      updateMask();
    }
    async function addAccessory(id) {
      const item = lookup(id);
      if (!item.accessorySlot) throw new Error(`${id} is not an accessory.`);
      compatibleAccessory(item, worn);
      const entry = await prepare(id);
      use(`accessory:${item.accessorySlot}`, entry);
    }
    const api = {
      root,
      animations: model.animations,
      setOutfit: (id, preset) => enqueue(() => dress(id, preset)),
      setFootwear: (id) => enqueue(async () => use("footwear", await prepare(id, "Footwear"))),
      setGarment: (id, preset = "original") => enqueue(async () => {
        const record = lookup(id);
        const current = worn.get("outfit")?.id;
        if (!record.componentOf || !record.compatibleOutfits.includes(current)) {
          throw new Error(`Garment ${id} is not fitted to ${current}.`);
        }
        if (!Object.hasOwn(record.presets, preset)) throw new Error(`Unknown palette ${preset}.`);
        const entry = await prepare(id);
        entry.preset = preset;
        paint(entry, record.presets[preset]);
        use(`garment:${record.slots[0]}`, entry);
        updateMask();
      }),
      clearGarment: (slot) => enqueue(() => {
        detach(`garment:${slot}`);
        updateMask();
      }),
      setHair: (id) => enqueue(async () => {
        const entry = await prepare(id, "Hairstyle");
        const check = new Map(worn);
        check.set("hair", entry);
        const hat = worn.get("accessory:head");
        if (hat) {
          try { compatibleAccessory(hat.item, check); } catch { detach("accessory:head"); }
        }
        use("hair", entry);
      }),
      setFacialHair: (id = null) => enqueue(async () => {
        if (id === null) detach("face");
        else use("face", await prepare(id, "Facial Accessories"));
      }),
      addAccessory: (id) => enqueue(() => addAccessory(id)),
      removeAccessory: (slot) => enqueue(() => detach(`accessory:${slot}`)),
      setColor: (assetId, materialName, color) => enqueue(() => {
        const entry = [...worn.values()].find((e) => e.id === assetId);
        if (!entry || !entry.materials.some((m) => m.name === materialName && m.color)) {
          throw new Error(`No visible material ${assetId}/${materialName}.`);
        }
        paint(entry, { [materialName]: color });
        colors.set(`${assetId}/${materialName}`, { assetId, materialName, color });
      }),
      snapshot() {
        return {
          entries: Object.fromEntries([...worn].map(([slot, value]) => [slot, value.id])),
          preset: presetName,
          garmentPresets: Object.fromEntries([...worn].filter(([slot]) => slot.startsWith("garment:"))
            .map(([slot, entry]) => [slot, entry.preset])),
          colors: [...colors.values()].map((x) => ({ ...x })),
        };
      },
      restore: (snapshot) => enqueue(async () => {
        const next = new Map(await Promise.all(Object.entries(snapshot.entries).map(async ([slot, id]) =>
          [slot, await prepare(id)])));
        for (const [slot, entry] of next) {
          if (slot.startsWith("accessory:")) compatibleAccessory(entry.item, next);
          if (slot.startsWith("garment:")) {
            if (!entry.item.compatibleOutfits.includes(next.get("outfit")?.id)) {
              throw new Error(`Garment ${entry.id} is incompatible with the saved outfit.`);
            }
            entry.preset = snapshot.garmentPresets?.[slot] ?? "original";
            paint(entry, entry.item.presets[entry.preset]);
          }
        }
        for (const slot of [...worn.keys()]) detach(slot);
        for (const [slot, entry] of next) use(slot, entry);
        presetName = snapshot.preset;
        for (const slot of ["outfit", "footwear"]) {
          const entry = worn.get(slot);
          if (entry) paint(entry, entry.item.presets?.[presetName]);
        }
        colors.clear();
        for (const c of snapshot.colors) {
          const entry = [...worn.values()].find((e) => e.id === c.assetId);
          if (entry) paint(entry, { [c.materialName]: c.color });
          colors.set(`${c.assetId}/${c.materialName}`, { ...c });
        }
        updateMask();
      }),
      dispose: () => enqueue(() => {
        for (const slot of [...worn.keys()]) detach(slot);
        const m = new Set();
        const s = new Set();
        root.traverse((node) => {
          if (node.isMesh) [node.material].flat().forEach((material) => m.add(material));
          if (node.isSkinnedMesh) s.add(node.skeleton);
        });
        for (const material of m) material.dispose();
        for (const skeleton of s) skeleton.dispose();
        root.removeFromParent();
      }),
    };
    if (defaults?.outfit) await api.setOutfit(defaults.outfit);
    if (defaults?.hair) await api.setHair(defaults.hair);
    if (defaults?.face) await api.setFacialHair(defaults.face);
    for (const id of defaults?.accessories ?? []) await api.addAccessory(id);
    return api;
  }

  return { createCharacter };
}
