"""Cala del Bue Marino, the shore east of the bathing place (Gianluca, 2026-12-23: 'broken elevation').
The site ground had a sheer 5 m drop there with scooped-out hollows. It becomes a lava shelf that goes down to the water in about
ten metres, uneven but without holes. Run after bue_marino.py, from the project folder: python3 sites/bue_shore.py"""
import gzip, struct, numpy as np
from scipy import ndimage as nd
F = 'web/assets/site_bue.bin'; raw = gzip.decompress(open(F, 'rb').read()); x0, y0, R, nx, ny = struct.unpack('<fffHH', raw[:16]); I = np.frombuffer(raw[16:], '<i2').reshape(ny, nx).copy()
no = I == -32768; PD = 60; Z0 = I / 100.0; Z = np.pad(Z0, PD, mode='edge'); no = np.pad(no, PD, mode='edge'); X, Y = np.meshgrid(x0 + (np.arange(-PD, nx + PD) + 0.5) * R, y0 + (np.arange(-PD, ny + PD) + 0.5) * R)
W = np.clip((X + 3092) / 14, 0, 1) * np.clip((-2880 - X) / 10, 0, 1); W = W * W * (3 - 2 * W) * np.clip((Y - y0) / 8, 0, 1)     # nothing moves at the site's own border
land = (Z > 0) & ~no; land = nd.binary_opening(nd.binary_closing(land, iterations=5), iterations=5)
d = nd.gaussian_filter(nd.distance_transform_edt(land) * R, 2); dw = nd.distance_transform_edt(~land) * R
L = np.where(land & (Z > 0), Z, 0); m = (land & (Z > 0)).astype(float); base = nd.gaussian_filter(nd.percentile_filter(np.where(land, Z, 5.2), 55, size=25), 6)
rng = np.random.default_rng(4); n = nd.gaussian_filter(rng.standard_normal(Z.shape), 5); n /= n.std(); n2 = nd.gaussian_filter(rng.standard_normal(Z.shape), 1.6); n2 /= n2.std()
shelf = 0.35 + 5.2 * (1 - np.exp(-np.maximum(d, 0) / 6.5)) * 1.12 + (0.28 * n + 0.09 * n2) * np.clip(d / 3, 0.25, 1) * np.clip((16 - d) / 6, 0, 1)
T = np.where(land, np.minimum(base + 0.05 * n * np.clip((16 - d) / 6, 0, 1), np.maximum(shelf, 0.15)), np.minimum(-0.15 - 0.42 * dw, 0)); T = np.where(land, T, np.maximum(T, np.where(no, -9, Z)))
keep = np.clip((d - 14) / 6, 0, 1); T = np.where(land, T * (1 - keep) + Z * keep, T)      # the path and everything behind it stay as they were
out = np.where(I == -32768, I, np.round((Z * (1 - W) + T * W) * 100)[PD:-PD, PD:-PD]).astype('<i2')
open(F, 'wb').write(gzip.compress(raw[:16] + out.tobytes(), 9)); print('changed', int((out != I).sum()), 'cells; path untouched beyond 20 m')
