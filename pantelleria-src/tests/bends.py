"""Measure how far the densified road bends stray from the supplied centreline.
Run from any directory. This is a geometric guard, not a survey of real roads.
"""
import gzip
import math
import struct
from pathlib import Path


def roads():
    path = Path(__file__).resolve().parents[2] / 'public/pantelleria-3d/detail.bin'
    with gzip.open(path) as f:
        def read(fmt):
            return struct.unpack('<' + fmt, f.read(struct.calcsize('<' + fmt)))
        nx, ny, rx, ry = read('4I')
        f.seek(nx * ny + rx * ry // 8, 1)
        for _ in range(read('I')[0]):
            f.seek(4 * read('BH')[1], 1)
        f.seek(f.tell() % 2, 1)
        f.seek(6 * read('I')[0], 1)
        for _ in range(read('I')[0]):
            tier, _, width, n = read('BBBH')
            points = [complex(x, y) / 4 for x, y, z in struct.iter_unpack('<hhH', f.read(6 * n))]
            if tier & 127 < 3 or width >= 12:
                yield points


def deviations(pts):
    for i, (b, c) in enumerate(zip(pts, pts[1:])):
        a, d = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 2)]
        length = abs(c - b)
        n = math.ceil(length / 2)
        for j in range(1, n):
            t = j / n
            base = b + (c - b) * t**2 * (3 - 2 * t)
            left = (c - a) * t * (1 - t)**2
            right = (d - b) * t**2 * (t - 1)

            def error(p):
                u = max(0, min(1, ((p - b) / (c - b)).real))
                return abs(p - (b + u * (c - b)))

            old = base + (left + right) * .5
            new = (base + left * min(.5, length / (length + abs(b - a)))
                   + right * min(.5, length / (length + abs(d - c))))
            yield error(old), error(new)


if __name__ == '__main__':
    samples = [pair for road in roads() for pair in deviations(road)]
    for name, values in zip(('original', 'bounded'), zip(*samples)):
        print(name, len(values), 'samples, max deviation', round(max(values), 3),
              'm, over 0.5 m', sum(v > .5 for v in values))
    assert max(x[1] for x in samples) <= max(x[0] for x in samples)
