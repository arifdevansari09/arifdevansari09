"""Process the original portrait into a transparent monochrome halftone PNG."""

from __future__ import annotations

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

from scripts.config import PROCESSED_PHOTO_PATH, REFERENCE_PHOTO_PATH


def _segment_portrait(gray: np.ndarray, radius_limit: float = 476.0) -> np.ndarray:
    """Segment the person cleanly using a sealed-edge exterior flood fill.

    Because both the background and parts of the dark hair/shirt are near-black,
    we first seal tiny gaps along the rim-lit hair/shoulder contour via morphological
    dilation, flood-fill the exterior background inside the circle, and erode back.
    """
    h, w = gray.shape
    cy, cx = h / 2.0, w / 2.0
    yy, xx = np.ogrid[:h, :w]
    inside_ring = ((xx - cx) ** 2 + (yy - cy) ** 2) <= (radius_limit ** 2)

    # Strong foreground edge/interior pixels (>10) sealed with a 7x7 max filter
    fg_seed = Image.fromarray(((gray > 10) & inside_ring).astype(np.uint8) * 255, mode="L")
    sealed = np.array(fg_seed.filter(ImageFilter.MaxFilter(size=7)), dtype=np.uint8) > 0

    bg = ~inside_ring
    visited = bg.copy()
    queue: deque[tuple[int, int]] = deque()

    seeds = [
        (int(w * 0.50), int(h * 0.05)),
        (int(w * 0.14), int(h * 0.25)),
        (int(w * 0.86), int(h * 0.25)),
        (int(w * 0.10), int(h * 0.50)),
        (int(w * 0.90), int(h * 0.50)),
        (int(w * 0.12), int(h * 0.72)),
        (int(w * 0.88), int(h * 0.72)),
    ]
    for sx, sy in seeds:
        if 0 <= sx < w and 0 <= sy < h and not visited[sy, sx] and not sealed[sy, sx]:
            visited[sy, sx] = True
            bg[sy, sx] = True
            queue.append((sy, sx))

    while queue:
        y, x = queue.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and not sealed[ny, nx]:
                visited[ny, nx] = True
                bg[ny, nx] = True
                queue.append((ny, nx))

    fg = (~bg).astype(np.uint8) * 255
    # Erode slightly to shave off the 3px dilation halo while keeping interior 100% solid
    fg_img = Image.fromarray(fg, mode="L").filter(ImageFilter.MinFilter(size=5))
    return np.array(fg_img, dtype=np.uint8) > 127


def _halftone_screen(gray_float: np.ndarray, cell_size: float = 3.2, angle_deg: float = 38.0) -> np.ndarray:
    """Generate a smooth rotated halftone dot screen matching grayscale luminance."""
    h, w = gray_float.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    theta = np.deg2rad(angle_deg)
    cos_t, sin_t = np.cos(theta), np.sin(theta)

    u = (xx * cos_t + yy * sin_t) / cell_size
    v = (-xx * sin_t + yy * cos_t) / cell_size

    du = u - np.round(u)
    dv = v - np.round(v)
    dist = np.sqrt(du * du + dv * dv) * np.sqrt(2.0)

    darkness = 1.0 - np.clip(gray_float / 255.0, 0.0, 1.0)
    dot_radius = np.sqrt(darkness) * 0.90
    edge = np.clip((dist - dot_radius) / 0.20 + 0.5, 0.0, 1.0)
    return edge * 255.0


def process_portrait(
    src_path: Path = REFERENCE_PHOTO_PATH,
    dst_path: Path = PROCESSED_PHOTO_PATH,
    output_size: int = 520,
) -> Path:
    """Create a transparent, crisp monochrome halftone portrait PNG."""
    im = Image.open(src_path).convert("L")
    im = ImageEnhance.Contrast(im).enhance(1.10)
    arr = np.array(im, dtype=np.uint8)

    fg_mask = _segment_portrait(arr, radius_limit=476.0)

    # Crop cleanly just above the circle-shoulder intersection for a flat baseline
    crop_top = 36
    crop_bottom = 795
    crop_left = 80
    crop_right = 944

    arr_crop = arr[crop_top:crop_bottom, crop_left:crop_right]
    mask_crop = fg_mask[crop_top:crop_bottom, crop_left:crop_right]

    mask_img = Image.fromarray((mask_crop.astype(np.uint8) * 255), mode="L")
    mask_img = mask_img.filter(ImageFilter.GaussianBlur(radius=0.9))

    aspect = arr_crop.shape[1] / arr_crop.shape[0]
    target_h = output_size
    target_w = int(round(target_h * aspect))

    gray_resized = Image.fromarray(arr_crop, mode="L").resize((target_w, target_h), Image.Resampling.LANCZOS)
    alpha_resized = mask_img.resize((target_w, target_h), Image.Resampling.LANCZOS)

    gray_f = np.array(gray_resized, dtype=np.float32)
    ht = _halftone_screen(gray_f, cell_size=3.0, angle_deg=38.0)

    # Blend fine halftone screen with crisp detail so face, glasses, hair & shirt stay natural
    blended = np.clip(0.42 * ht + 0.58 * gray_f, 24.0, 246.0).astype(np.uint8)

    r = np.clip(blended * 0.98 + 4, 24, 248).astype(np.uint8)
    g = np.clip(blended * 0.97 + 4, 24, 246).astype(np.uint8)
    b = np.clip(blended * 0.95 + 6, 26, 242).astype(np.uint8)
    a = np.array(alpha_resized, dtype=np.uint8)

    rgba = np.stack([r, g, b, a], axis=-1)
    out_img = Image.fromarray(rgba, mode="RGBA")
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(dst_path, "PNG", optimize=True)
    return dst_path


if __name__ == "__main__":
    out = process_portrait()
    print(f"Saved processed halftone portrait to {out}")
