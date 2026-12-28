#!/usr/bin/env python3
"""Blue channel of coast.png: the true distance to land / 600 m, moles included, for the shelter map (SHELTER in map.src.html).
Red and green stay as they are. Run it last, after anything that rewrites coast.png (web_assets.py, coast_sea.py, town.py):
  python3 pantelleria-src/coast_shelter.py public/pantelleria-3d/coast.png"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
p = sys.argv[1]; im = np.asarray(Image.open(p).convert('RGB')).copy(); h, w = im.shape[:2]
d = np.where(im[..., 1] < 253, im[..., 1] / 255 * 64, im[..., 0] / 255 * 600)
D = edt(d >= 1.2, sampling=(13400 / h, 15200 / w))   # metres per pixel, north-south and east-west
im[..., 2] = np.clip(np.floor(D / 600 * 255), 0, 255).astype(np.uint8)
Image.fromarray(im).save(p, optimize=True)
