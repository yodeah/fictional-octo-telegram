"""Varro's kit: the murmillo's own pieces in warm bronze, and a soldier's kilt in his team's color."""

import numpy as np

import armor
import gear
import kalypso
from armor import GOLD, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, grid, merged, mix
from sdf import Part, smoothstep, vec

BUILD = {'leg': 1.40, 'trunk': 1.60, 'arm': 1.48}
WARM, WARM_DEEP, WARM_LIGHT = np.array((.90, .62, .27)), np.array((.42, .22, .09)), np.array((1, .86, .56))
IRONS = ('Helmet bowl', 'Greave')


def bronzed(part):
    """The same piece cast in bronze: what was grey iron takes the warm metal's shades, gilding stays."""
    out = part.moved(np.eye(3), np.zeros(3))
    paint = np.asarray(part.paint)
    light = paint.mean(1)
    grey = paint[:, 2] > paint[:, 0] * .92
    warm = mix(mix(WARM_DEEP, WARM, smoothstep(.18, .62, light)), WARM_LIGHT, smoothstep(.70, .95, light) * .45)
    out.paint = np.where(grey[:, None], warm, paint).astype(np.float32)
    return out


@gear.once
def helmet():
    return [bronzed(part) if part.name in IRONS else part for part in gear.helmet()]


def kilt(s, fields, sway):
    """Heavy pleated wool to above the knee, with short studded straps over its top."""
    angles = np.linspace(-np.pi, np.pi, 181)[:-1]
    lengths = .50 + .05 * np.exp(-(angles / .6) ** 4) + .010 * np.sin(angles * 15)
    parts = [armor.cloth(s, fields, angles, lengths, sway, hem=.88, offset=.020, pleat=.030, pleats=15, flare=.085)]
    strips = []
    for i in range(14):
        a = (i + .5) / 14 * 2 * np.pi - np.pi + np.linspace(-.150, .150, 7)
        points, v, _ = armor.drape(s, fields, a, np.full(7, .135), .050, rows_=16, sway=[x * .4 for x in sway], flare=.035)
        across = np.linspace(-1, 1, 7)
        points[-1, :, 2] += .030 * across ** 2
        points[-2, :, 2] += .010 * across ** 2
        verts, faces = grid(points)
        t, u = np.repeat(v, 7), np.tile(np.abs(across), len(v))
        color = mix(mix(LEATHER, LEATHER_DEEP, smoothstep(.5, 1, np.sin(t * 16) * .5 + .5) * .35), LEATHER_WORN, (u > .85) * .7)
        plate = t > .58
        color = np.where(plate[:, None], mix(GOLD, GOLD_DEEP, (t < .66) * .8), color)
        strips.append(Part('Strip', verts, faces, None, color, plate * 1., np.where(u > .85, 1., .8)))
    return [*parts, merged('Pteruges', strips)]


def dress(s, fields, sway):
    legs = [bronzed(part) if part.name in IRONS else part for part in armor.greave(s, fields)]
    return [*armor.belt(s, fields), *armor.baldric(s, fields), *kilt(s, fields, sway), *armor.manica(s, fields), *armor.pauldron(s, fields),
            *armor.bracer(s, fields), *legs, *armor.wraps(s, fields), *armor.sandals(s, fields)]


@gear.once
def blade():
    """His broad short blade, ground like Kalypso's, so that edge on it is bright steel and no black line."""
    x = np.linspace(.135, gear.BLADE_REACH * 1.38, 60)
    wide = np.interp(x, (.135, .20, .32, .50, .72, .90, 1.02, 1.12, 1.22, x[-1]), (.082, .086, .080, .072, .072, .082, .084, .072, .042, .001))
    return kalypso.blade('Blade', x, x * 0, wide, np.interp(x, (.135, .90, 1.12, x[-1]), (.050, .048, .036, .001)), .35)


def carry(s, pose):
    """gear.carry with his own helmet and blade."""
    parts = [part for part in gear.carry(s, pose) if part.name not in ('Helmet bowl', 'Blade')]
    bowl = next(part for part in helmet() if part.name == 'Helmet bowl')
    grip, sword = gear.held(s, pose)
    return [*parts, bowl.moved(s.head, s.j['head'] - vec(0, 0, .02)), *gear.dropped([blade().moved(sword, grip)], pose)]
