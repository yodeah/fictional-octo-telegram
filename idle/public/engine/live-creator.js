// The creator's packs include the body, rag and optional clothes in the selected weapon's rest pose.
// The original rig supplies the motion. Only the index list needs to change when a garment comes off.
(function () {
  const { load } = window.HadesLiveModel;
  const slots = ['torso', 'arms', 'feet', 'head'];

  function dressed(model, look) {
    const faces = [];
    let start = 0;
    for (const [group, , , , count] of model.pieces) {
      const end = start + count * 3;
      if (!slots.includes(group) || look[group]) faces.push(model.faces.subarray(start, end));
      start = end;
    }
    const selected = new Uint16Array(faces.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    for (const part of faces) {
      selected.set(part, offset);
      offset += part.length;
    }
    return { ...model, faces: selected, triangles: selected.length / 3, custom: true };
  }

  async function outfit(look) {
    const model = await load(look.rig ? 'custom-' + look.rig : 'custom');
    return dressed(model, look);
  }

  window.HadesLiveCreator = { slots, outfit };
})();
