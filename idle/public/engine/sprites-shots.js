// How a shot kicks and how the string hand goes back for the next arrow.
(function (root) {
  const Painter = root.HadesPaint;
  const {
    ease, add, lerp, sub
  } = Painter;

  // ---- Shots ----

  // Where each crossbow sits, as [forward, right, height over the chest, pitch]: carried, aimed and
  // being loaded, and how hard it kicks.
  const crossbows = {
    heavycrossbow: { low: [.25, .13, -.42, -.22], up: [.25, .13, -.1, .03], load: [.34, .12, -.3, -1.0], kick: 1 },
    crossbow: { low: [.2, .2, -.4, -.72], up: [.3, .1, -.02, 0], load: [.16, .2, -.34, .68], kick: .8 },
    bow: { low: [.26, .2, -.5, -.3], up: [.3, .16, -.22, .02], load: [.24, .18, -.4, .1], kick: .6 }
  };
  // A shot kicks hardest on the frame it leaves and has died away a third into the recovery.
  const shotKick = (anim, t) => anim === 'active' ? 1 - .2 * ease(t) : anim === 'recover' ? .8 * (1 - ease(Math.min(1, t / .35))) : 0;

  // The shoulders and head take the kick: the trigger shoulder is driven back, the chest gives and
  // the head snaps away from the sight. A negative kick hunches over the weapon instead.
  function takeKick(j, vector, k) {
    if (!k) return;
    j.shoulderR = add(j.shoulderR, vector(-.16 * k, .02 * k, .04 * k));
    j.shoulderL = add(j.shoulderL, vector(-.05 * k, 0, .02 * k));
    j.chest = add(j.chest, vector(-.08 * k, 0, 0));
    j.neck = add(j.neck, vector(-.12 * k, 0, 0));
    j.head = add(j.head, vector(-.18 * k, 0, .02 * k));
  }

  // The string hand after the release: it flies wide past the ear, reaches back to the quiver and
  // brings the next arrow to the string. The bow stays in the other hand, so the weapon is told how
  // far the hand has left it.
  function stringHand(j, p, anim, t, P, vector, back, chestZ) {
    const nock = j.handR, wide = add(nock, vector(-.16, .26, .03));
    const quiver = P(back - .46, .36, chestZ + .56);
    j.handR = anim === 'active' ? lerp(nock, wide, .8 + .2 * ease(Math.min(1, t * 2.5)))
      : t <= .5 ? lerp(wide, quiver, ease(t * 2)) : lerp(quiver, nock, ease((t - .5) * 4));
    const ammo = anim === 'recover' && t >= .4 ? j.handR : null;
    p.charge = { flung: sub(j.handR, nock), ammo, up: vector(.3, -.2, .93) };
  }

  Object.assign(Painter, {
    stringHand, takeKick, shotKick, crossbows
  });
})(this);
