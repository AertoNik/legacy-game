/** A loader cache owns immutable source scenes, textures and geometry. */
export function createAssetLoader(gltfLoader, baseURL) {
  const pending = new Map();
  return {
    load(record) {
      const url = new URL(record.glb, baseURL).href;
      if (!pending.has(url)) {
        pending.set(url, Promise.resolve().then(() => gltfLoader.loadAsync(url)).catch((error) => {
          pending.delete(url);
          throw error;
        }));
      }
      return pending.get(url);
    },
  };
}

export function cloneCharacter(THREE, source) {
  const copy = source.clone(true);
  const sourceNodes = [];
  const copyNodes = [];
  source.traverse((node) => sourceNodes.push(node));
  copy.traverse((node) => copyNodes.push(node));
  const nodeMap = new Map(sourceNodes.map((node, i) => [node, copyNodes[i]]));
  const skins = new Map();
  const materials = new Map();
  sourceNodes.forEach((node, i) => {
    const duplicate = copyNodes[i];
    if (node.isMesh) cloneMaterials(duplicate, materials);
    if (!node.isSkinnedMesh) return;
    if (!skins.has(node.skeleton)) {
      const bones = node.skeleton.bones.map((bone) => nodeMap.get(bone));
      if (bones.some((bone) => !bone)) throw new Error("The base scene is missing a joint.");
      skins.set(node.skeleton, new THREE.Skeleton(bones, node.skeleton.boneInverses.map((m) => m.clone())));
    }
    duplicate.bind(skins.get(node.skeleton), node.bindMatrix.clone());
    duplicate.frustumCulled = false;
  });
  return copy;
}

export function cloneMaterials(mesh, local) {
  const clone = (m) => {
    if (!local.has(m)) local.set(m, m.clone());
    return local.get(m);
  };
  mesh.material = Array.isArray(mesh.material) ? mesh.material.map(clone) : clone(mesh.material);
}
