// The creator's packs include the body, rag and optional clothes in the selected weapon's rest pose.
// The original rig supplies motion. Each look chooses triangles and paints a private copy of the mesh. `board` is the rig whose shield is carried, or `none`. `paint` has
// colors of the game's own for skin and hair, in place of the names of these, and for the metal of his weapon (hunt-3d.js). `shape` is a weapon of live-forge.js
// in place of the rig's own, and `body` whose body it is: `woman`, `between`, or the man's if nothing is said.
// `garments` are clothes in files of their own, each a name and the color of its metal (live-garment.js), in place of the pack's.
(function () {
  const { load } = window.HadesLiveModel, { figure } = window.HadesLiveForge, { fitted, isShield } = window.HadesLiveShield, Finish = window.HadesLiveFinish, Garment = window.HadesLiveGarment;
  const slots = ['torso', 'arms', 'feet', 'head'];
  const styles = ['bald', 'cropped', 'tied', 'braided'];
  const skinTones = { Ivory: '#f5cbac', Sand: '#dda57e', Bronze: '#bd7c57', Copper: '#a65e3b', Umber: '#7d4934', Ebony: '#523025' };
  const hairColors = { Black: '#271c1e', Brown: '#663b26', Auburn: '#a84322', Blond: '#e7b658', Silver: '#cbc9d0' };

  function appearance(value) {
    return {
      skin: Object.keys(skinTones).includes(value?.skin) ? value.skin : 'Bronze',
      hair: styles.includes(value?.hair) ? value.hair : 'bald',
      color: Object.keys(hairColors).includes(value?.color) ? value.color : 'Brown'
    };
  }

  // What of a weapon shows the metal it was made of, and how bright that is as it was sculpted.
  const METALS = { Blade: 222, 'Axe head': 170, 'Maul head': 146, 'Maul bands': 96, 'Flail head': 114, Limbs: 184, 'Bow horns': 190, 'Arrow head': 170 };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const base = rgb(skinTones.Bronze);

  // Keep the original value differences in the skin and the highlights in the strands.
  function tint(mesh, first, count, factor) {
    for (let i = first; i < first + count; i++) {
      const start = i * 28 + 12;
      for (let k = 0; k < 3; k++) {
        const value = mesh[start + k];
        // Roll off bright paint gradually so even silver strands retain their texture.
        const shoulder = 1 + Math.max(0, factor[k] - 1) * (value / 255) ** 2;
        mesh[start + k] = Math.round(value * factor[k] / shoulder);
      }
    }
  }

  function skinPaint(mesh, model, tone) {
    const factor = rgb(tone).map((v, i) => v / base[i]);
    for (const [group, name, first, count] of model.pieces) {
      if (group === 'skin' && name !== 'Eyeball') tint(mesh, first, count, factor);
    }
    // The brow, eyelid and lip paint is blended into the skin by the sculptor.
    for (const [vertex, weight] of model.details) {
      const offset = vertex * 28 + 12;
      for (let k = offset; k < offset + 3; k++) {
        mesh[k] = Math.round(mesh[k] + (model.mesh[k] - mesh[k]) * weight / 255);
      }
    }
  }

  function dressed(model, look) {
    const faces = [];
    const { skin: named, hair, color } = appearance(look), skin = look.paint?.skin ?? skinTones[named], bronze = skin === skinTones.Bronze;
    const style = look.head ? 'bald' : hair;
    const metal = look.paint?.metal && rgb(look.paint.metal);
    const mesh = bronze && !metal && style === 'bald' && look.finish !== 'rust' && !model.coat ? model.mesh : model.mesh.slice();
    if (!bronze) skinPaint(mesh, model, skin);
    Finish.paint(mesh, model, look.finish);
    Garment.paint(mesh, model);
    const strands = rgb(look.paint?.hair ?? hairColors[color]).map(value => value / 158);
    let start = 0;
    for (const [group, name, first, vertices, count] of model.pieces) {
      const end = start + count * 3;
      if (look.board === 'none' && isShield([group, name])) {
        start = end;
        continue;
      }
      if (metal && group === 'weapon' && METALS[name]) tint(mesh, first, vertices, metal.map(value => value / METALS[name]));
      const isHair = styles.includes(group) || group === 'swept';
      if (isHair) {
        if (group === style || (group === 'swept' && (style === 'tied' || style === 'braided'))) {
          faces.push(model.faces.subarray(start, end));
          tint(mesh, first, vertices, strands);
        }
      } else if (!slots.includes(group) || look[group]) faces.push(model.faces.subarray(start, end));
      start = end;
    }
    const selected = new Uint16Array(faces.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    for (const part of faces) {
      selected.set(part, offset);
      offset += part.length;
    }
    return { ...model, mesh, faces: selected, triangles: selected.length / 3, custom: true };
  }

  async function outfit(look) {
    const swapped = look.board && look.board !== 'none' && look.board !== look.rig;
    const [model, garments] = await Promise.all([
      swapped ? fitted(look.rig, look.board, look.shape, look.body) : look.rig ? figure(look.rig, look.shape, look.body) : load('custom'), Garment.fetched(look.garments, look.body)
    ]);
    return dressed(garments.length ? Garment.dress(model, garments.map(({ file }) => file), garments.map(({ one }) => one)) : model, look);
  }

  window.HadesLiveCreator = { slots, styles, skinTones, hairColors, appearance, outfit };
})();
