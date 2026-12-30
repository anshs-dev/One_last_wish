"""
Generate an anatomically faithful 3D two-hand heart gesture (🫶) drone-light point cloud
AND a calligraphic "Anshu" stardust stroke dataset, plus multi-angle verification renders.

Outputs:
  - public/assets/heart-hands.bin  (compact Float32/Uint8 binary for instant WebGL loading)
  - public/assets/heart-hands.meta.json
  - public/assets/anshu-script.json (normalized calligraphy strokes for the inner heart)
  - scripts/verify_hands.png (multi-angle visual verification chart)
"""

import json
import math
import os
import struct
import numpy as np
from scipy.interpolate import splprep, splev
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

RNG = np.random.default_rng(20270101)

# ---------------------------------------------------------------------------
# Helpers: smooth tubular surface sampling along 3D splines with anatomical
# cross-sections, ridge highlights, and contour-weighted drone density
# ---------------------------------------------------------------------------

def eval_spline_frame(pts, n_samples=64):
    """Fit smooth cubic B-spline through control points and return curve + T, N, B frames."""
    pts = np.asarray(pts, dtype=np.float64)
    k = min(3, len(pts) - 1)
    tck, _ = splprep([pts[:, 0], pts[:, 1], pts[:, 2]], s=0.0, k=k)
    u = np.linspace(0.0, 1.0, n_samples)
    c = np.vstack(splev(u, tck)).T
    d1 = np.vstack(splev(u, tck, der=1)).T
    T = d1 / (np.linalg.norm(d1, axis=1, keepdims=True) + 1e-9)

    # Parallel transport frame to avoid twisting artifacts
    N = np.zeros_like(T)
    B = np.zeros_like(T)
    ref = np.array([0.0, 0.0, 1.0])
    if abs(np.dot(T[0], ref)) > 0.9:
        ref = np.array([0.0, 1.0, 0.0])
    b0 = np.cross(T[0], ref)
    b0 /= np.linalg.norm(b0) + 1e-9
    n0 = np.cross(b0, T[0])
    N[0], B[0] = n0, b0

    for i in range(1, n_samples):
        v = np.cross(T[i - 1], T[i])
        s = np.linalg.norm(v)
        if s < 1e-7:
            N[i] = N[i - 1]
            B[i] = B[i - 1]
        else:
            axis = v / s
            angle = math.atan2(s, np.clip(np.dot(T[i - 1], T[i]), -1.0, 1.0))
            ca, sa = math.cos(angle), math.sin(angle)
            # Rodrigues rotation
            def rot(vec):
                return vec * ca + np.cross(axis, vec) * sa + axis * np.dot(axis, vec) * (1.0 - ca)
            N[i] = rot(N[i - 1])
            N[i] /= np.linalg.norm(N[i]) + 1e-9
            B[i] = np.cross(T[i], N[i])
            B[i] /= np.linalg.norm(B[i]) + 1e-9
    return u, c, T, N, B


def sample_tube(
    pts,
    radii_xy,
    count,
    role=1.0,
    contour_bias=0.52,
    cap_start=False,
    cap_end=True,
    fade_start=0.0,
    knuckle_us=(),
    knuckle_bump=0.08,
    rim_boost_dir=np.array([0.0, 0.0, 1.0]),
    seed_offset=0.0,
):
    """
    Sample drone lights on a sculpted anatomical tube.
    radii_xy: list of (u, rx, rz) giving elliptical cross-section along spine.
      rx acts along N, rz acts along B (depth).
    Returns dict of arrays: pos (N,3), normal (N,3), role (N,), rim (N,), tier (N,)
    """
    radii_xy = np.asarray(radii_xy, dtype=np.float64)
    u_ctrl, rx_ctrl, rz_ctrl = radii_xy[:, 0], radii_xy[:, 1], radii_xy[:, 2]

    _, c, T, N, B = eval_spline_frame(pts, n_samples=96)
    u_grid = np.linspace(0.0, 1.0, 96)

    # Stratified-ish u sampling with slightly more density near tips and knuckles
    u_raw = RNG.random(count)
    # Mix uniform + tip-focused
    n_contour = int(count * contour_bias)
    n_surface = count - n_contour

    u_all = np.concatenate([
        np.linspace(0.015, 0.992, n_contour) + (RNG.random(n_contour) - 0.5) * (1.0 / max(n_contour, 1)),
        u_raw[n_contour:],
    ])
    u_all = np.clip(u_all, 0.0, 1.0)

    # Interpolate frame
    idx_f = u_all * 95.0
    i0 = np.clip(idx_f.astype(int), 0, 94)
    frac = (idx_f - i0)[:, None]

    pos_c = c[i0] * (1.0 - frac) + c[i0 + 1] * frac
    nv = N[i0] * (1.0 - frac) + N[i0 + 1] * frac
    bv = B[i0] * (1.0 - frac) + B[i0 + 1] * frac
    tv = T[i0] * (1.0 - frac) + T[i0 + 1] * frac
    nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-9
    bv /= np.linalg.norm(bv, axis=1, keepdims=True) + 1e-9
    tv /= np.linalg.norm(tv, axis=1, keepdims=True) + 1e-9

    rx = np.interp(u_all, u_ctrl, rx_ctrl)
    rz = np.interp(u_all, u_ctrl, rz_ctrl)

    # Subtle anatomical knuckle swells
    if knuckle_us:
        bump = np.zeros_like(u_all)
        for ku in knuckle_us:
            bump += np.exp(-((u_all - ku) / 0.055) ** 2)
        rx *= 1.0 + knuckle_bump * bump
        rz *= 1.0 + (knuckle_bump * 0.7) * bump

    # Angle around cross-section: contour points strongly favor the silhouette edges
    # perpendicular to viewing direction (camera at +Z) so hands look razor crisp!
    theta = RNG.random(count) * 2.0 * math.pi
    if n_contour > 0:
        # Compute silhouette angles where normal is nearly perpendicular to view (+Z)
        view_dir = np.array([0.0, 0.0, 1.0])
        nz = np.dot(nv[:n_contour], view_dir)
        bz = np.dot(bv[:n_contour], view_dir)
        base_angle = np.arctan2(nz, -bz)  # cos(th)*nz + sin(th)*bz ≈ 0
        side = np.where(RNG.random(n_contour) > 0.5, 0.0, math.pi)
        jitter = RNG.normal(0.0, 0.16, n_contour)
        theta[:n_contour] = base_angle + side + jitter

    ct = np.cos(theta)
    st = np.sin(theta)

    # Slight radial thickness variation so it feels like a luminous sculpture shell
    shell = 1.0 + RNG.normal(0.0, 0.018, count)
    offset = (ct * rx * shell)[:, None] * nv + (st * rz * shell)[:, None] * bv
    nrm = (ct[:, None] * nv / (rx[:, None] + 1e-6)) + (st[:, None] * bv / (rz[:, None] + 1e-6))
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9

    pos = pos_c + offset

    # Rounded hemispherical fingertip cap
    if cap_end:
        n_cap = max(24, int(count * 0.09))
        cap_idx = RNG.choice(n_surface, size=min(n_cap, n_surface), replace=False) + n_contour
        phi = RNG.random(len(cap_idx)) * (math.pi * 0.48)
        ang = RNG.random(len(cap_idx)) * 2.0 * math.pi
        r_end_x = rx_ctrl[-1] * 0.96
        r_end_z = rz_ctrl[-1] * 0.96
        r_end_t = min(r_end_x, r_end_z) * 1.15
        ce = c[-1]
        ne, be, te = N[-1], B[-1], T[-1]
        sp, cp = np.sin(phi), np.cos(phi)
        ca, sa = np.cos(ang), np.sin(ang)
        cap_p = (
            ce[None, :]
            + (cp * ca * r_end_x)[:, None] * ne[None, :]
            + (cp * sa * r_end_z)[:, None] * be[None, :]
            + (sp * r_end_t)[:, None] * te[None, :]
        )
        cap_n = (
            (cp * ca)[:, None] * ne[None, :]
            + (cp * sa)[:, None] * be[None, :]
            + sp[:, None] * te[None, :]
        )
        cap_n /= np.linalg.norm(cap_n, axis=1, keepdims=True) + 1e-9
        pos[cap_idx] = cap_p
        nrm[cap_idx] = cap_n
        u_all[cap_idx] = 1.0

    # Fade factor at wrist base so wrist dissolves organically into starlight
    alpha = np.ones(count, dtype=np.float64)
    if fade_start > 0.0:
        alpha = np.clip((u_all - 0.0) / fade_start, 0.12, 1.0)
        # Stochastically thin bottom wrist edge
        keep = RNG.random(count) < np.power(alpha, 0.72)
        pos = pos[keep]
        nrm = nrm[keep]
        u_all = u_all[keep]
        alpha = alpha[keep]

    # Rim strength: highest on silhouette perpendicular to camera + explicit contour points
    n_len = len(pos)
    rim = np.power(1.0 - np.abs(nrm[:, 2]), 1.35)
    rim = np.clip(rim, 0.0, 1.0)

    # Extra sparkle bias on inner rim facing heart center (0, 0.15)
    to_heart = np.array([0.0, 0.15, 0.0])[None, :] - pos
    to_heart_n = to_heart / (np.linalg.norm(to_heart, axis=1, keepdims=True) + 1e-9)
    heart_face = np.clip(np.sum(nrm * to_heart_n, axis=1), 0.0, 1.0)
    rim = np.clip(rim * 0.72 + heart_face * 0.45, 0.0, 1.0)

    role_arr = np.full(n_len, role, dtype=np.float64)
    return {
        "pos": pos,
        "nrm": nrm,
        "rim": rim,
        "role": role_arr,
        "alpha": alpha,
    }


def sample_palm_loft(
    inner_pts,
    outer_pts,
    thickness_fn,
    count,
    role=2.0,
    z_curve_amp=0.14,
    contour_bias=0.45,
):
    """
    Create a sculpted curved palm / dorsal hand surface spanning between
    inner contour spline (thumb-web / index side) and outer contour spline (pinky / ulnar side).
    """
    _, ci, _, _, _ = eval_spline_frame(inner_pts, n_samples=64)
    _, co, _, _, _ = eval_spline_frame(outer_pts, n_samples=64)

    n_contour = int(count * contour_bias)
    n_fill = count - n_contour

    # u along wrist -> knuckles [0..1], v across inner -> outer [0..1]
    u_fill = RNG.random(n_fill)
    v_fill = RNG.random(n_fill)

    # Contour hugs inner edge (v≈0), outer edge (v≈1), and metacarpal knuckle arch (u≈1)
    n_in = int(n_contour * 0.46)
    n_out = int(n_contour * 0.34)
    n_kn = n_contour - n_in - n_out

    u_c = np.concatenate([
        RNG.random(n_in),
        RNG.random(n_out),
        0.92 + 0.08 * RNG.random(n_kn),
    ])
    v_c = np.concatenate([
        np.clip(RNG.normal(0.03, 0.025, n_in), 0.0, 0.14),
        np.clip(RNG.normal(0.97, 0.025, n_out), 0.86, 1.0),
        RNG.random(n_kn),
    ])

    u = np.concatenate([u_c, u_fill])
    v = np.concatenate([v_c, v_fill])

    idx_f = u * 63.0
    i0 = np.clip(idx_f.astype(int), 0, 62)
    frac = (idx_f - i0)[:, None]
    p_in = ci[i0] * (1.0 - frac) + ci[i0 + 1] * frac
    p_out = co[i0] * (1.0 - frac) + co[i0 + 1] * frac

    # Slight arch bowing in the palm
    base = p_in * (1.0 - v[:, None]) + p_out * v[:, None]
    arch = np.sin(v * math.pi)
    thick = thickness_fn(u, v)

    # Pick front or back face of palm with rim bias at v=0, v=1
    face = np.where(RNG.random(count) > 0.5, 1.0, -1.0)
    # Soft rounded edge profile so palm feels fleshy and sculpted, not sheet-thin
    edge_profile = np.sqrt(np.clip(4.0 * v * (1.0 - v), 0.0, 1.0))
    z_offset = face * thick * (0.28 + 0.72 * edge_profile) + z_curve_amp * arch * (0.6 + 0.4 * u)

    # Tiny natural thenar eminence bulge near thumb side base (low u, low v)
    thenar = np.exp(-(((u - 0.24) / 0.26) ** 2 + ((v - 0.22) / 0.22) ** 2))
    z_offset += face * 0.11 * thenar

    # Delicate tendon/metacarpal ridges running toward fingers on the back of the hand
    tendon = 0.022 * np.sin(v * math.pi * 4.0) * np.clip(u, 0.2, 1.0) * np.where(face < 0, 1.0, 0.25)
    pos = base.copy()
    pos[:, 2] += z_offset + tendon

    # Gentle normal approximation
    nrm = np.zeros_like(pos)
    nrm[:, 2] = face * np.clip(edge_profile, 0.15, 1.0)
    # Outward edge normals near inner/outer palm boundaries
    side_dir = p_out - p_in
    side_dir /= np.linalg.norm(side_dir, axis=1, keepdims=True) + 1e-9
    edge_sign = np.where(v < 0.5, -1.0, 1.0)
    edge_weight = np.power(np.abs(v - 0.5) * 2.0, 2.2)
    nrm += side_dir * (edge_sign * edge_weight)[:, None]
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9

    rim = np.clip(np.power(1.0 - np.abs(nrm[:, 2]), 1.15) * 0.8 + edge_weight * 0.45, 0.0, 1.0)
    # Subtle soft fade at very bottom wrist edge
    alpha = np.clip(u / 0.14, 0.22, 1.0)
    keep = RNG.random(count) < np.power(alpha, 0.55)
    return {
        "pos": pos[keep],
        "nrm": nrm[keep],
        "rim": rim[keep],
        "role": np.full(keep.sum(), role, dtype=np.float64),
        "alpha": alpha[keep],
    }


def build_single_hand(side=-1.0, total_scale=1.0):
    """
    Build the LEFT hand (side = -1.0) or RIGHT hand (side = +1.0) making the iconic 🫶 gesture.
    Design coordinates for the LEFT hand (mirrored along X for RIGHT):
      Heart negative space:
        top valley cleft:  (0.00, +1.04)
        lobe peak inner:   (-0.78, +1.42)
        widest heart wall: (-1.18, +0.26)
        bottom V vertex:   (0.00, -1.06)
    """
    parts = []

    def m(pts):
        """Mirror X for right hand + tiny organic human asymmetry."""
        out = []
        asym_y = 0.015 if side > 0 else 0.0
        asym_z = -0.02 if side > 0 else 0.0
        for x, y, z in pts:
            out.append((x * (-side), y + asym_y, z + asym_z))
        return out

    # Role codes:
    # 0.0 = wrist / forearm (soft constellation fade)
    # 1.0 = index finger (hero frontmost upper heart arc)
    # 2.0 = middle, ring, pinky fingers (tucked gracefully behind & slightly higher)
    # 3.0 = thumb (hero bottom V of heart)
    # 4.0 = palm / metacarpal arch / thenar cushion

    # 1. FOREARM / WRIST entering smoothly from bottom-left diagonal (~46°)
    wrist_pts = m([
        (-3.26, -2.62, -0.26),
        (-2.72, -1.98, -0.18),
        (-2.22, -1.36, -0.10),
        (-1.82, -0.82, -0.04),
        (-1.72, -0.44, -0.02),
    ])
    wrist_radii = [
        (0.00, 0.36, 0.25),
        (0.28, 0.33, 0.23),
        (0.55, 0.33, 0.23),
        (0.78, 0.40, 0.26),
        (1.00, 0.42, 0.26),
    ]
    parts.append(sample_tube(
        wrist_pts, wrist_radii, count=1280, role=0.0,
        contour_bias=0.28, cap_end=False, fade_start=0.44,
    ))

    # 2. SCULPTED PALM / BACK-OF-HAND BRIDGE (wider, fuller, seamless with wrist & thumb!)
    palm_inner = m([
        (-1.74, -1.04, 0.02),
        (-1.48, -0.66, 0.08),
        (-1.38, -0.20, 0.11),
        (-1.46,  0.28, 0.13),
        (-1.58,  0.64, 0.14),
    ])
    palm_outer = m([
        (-2.14, -1.26, -0.16),
        (-2.36, -0.68, -0.22),
        (-2.42, -0.08, -0.24),
        (-2.32,  0.42, -0.22),
        (-2.14,  0.70, -0.19),
    ])
    parts.append(sample_palm_loft(
        palm_inner, palm_outer,
        thickness_fn=lambda u, v: 0.21 + 0.055 * np.sin(u * math.pi) - 0.025 * v,
        count=2180, role=4.0, z_curve_amp=0.14, contour_bias=0.30,
    ))

    # 3. THENAR EMINENCE (seamless rounded thumb pad bridging wrist -> thumb base!)
    thenar_pts = m([
        (-1.98, -1.16, 0.04),
        (-1.60, -1.08, 0.11),
        (-1.22, -1.01, 0.15),
    ])
    thenar_radii = [
        (0.0, 0.34, 0.23),
        (0.5, 0.31, 0.22),
        (1.0, 0.22, 0.18),
    ]
    parts.append(sample_tube(
        thenar_pts, thenar_radii, count=680, role=4.0,
        contour_bias=0.24, cap_end=False,
    ))

    # 4. THUMB — graceful, smooth, fleshy diagonal arc forming the bottom V of the heart!
    thumb_pts = m([
        (-1.42, -0.98, 0.14),
        (-0.98, -1.04, 0.16),
        (-0.52, -1.17, 0.15),
        (-0.075, -1.32, 0.13),
    ])
    thumb_radii = [
        (0.00, 0.220, 0.182),
        (0.32, 0.186, 0.155),
        (0.68, 0.160, 0.135),
        (0.92, 0.146, 0.122),
        (1.00, 0.116, 0.096),
    ]
    parts.append(sample_tube(
        thumb_pts, thumb_radii, count=1220, role=3.0,
        contour_bias=0.34, cap_end=True,
        knuckle_us=(0.38, 0.72), knuckle_bump=0.06,
    ))

    # 5. INDEX FINGER — hero frontmost upper heart arc creating the crisp top cleft!
    index_pts = m([
        (-1.60, 0.52, 0.14),
        (-1.54, 1.00, 0.17),
        (-1.22, 1.42, 0.18),
        (-0.66, 1.50, 0.17),
        (-0.18, 1.24, 0.14),
        (-0.055, 0.96, 0.12),
    ])
    index_radii = [
        (0.00, 0.175, 0.152),
        (0.28, 0.156, 0.136),
        (0.58, 0.140, 0.122),
        (0.84, 0.124, 0.106),
        (1.00, 0.096, 0.082),
    ]
    parts.append(sample_tube(
        index_pts, index_radii, count=1320, role=1.0,
        contour_bias=0.36, cap_end=True,
        knuckle_us=(0.14, 0.48, 0.78), knuckle_bump=0.07,
    ))

    # 6. MIDDLE FINGER — cupped snugly right behind & slightly taller than index
    middle_pts = m([
        (-1.78, 0.50, -0.06),
        (-1.72, 1.06, -0.06),
        (-1.38, 1.56, -0.06),
        (-0.78, 1.70, -0.05),
        (-0.26, 1.46, -0.04),
        (-0.08, 1.18, -0.03),
    ])
    middle_radii = [
        (0.00, 0.168, 0.145),
        (0.30, 0.150, 0.130),
        (0.60, 0.134, 0.116),
        (0.86, 0.118, 0.100),
        (1.00, 0.092, 0.078),
    ]
    parts.append(sample_tube(
        middle_pts, middle_radii, count=1080, role=2.0,
        contour_bias=0.34, cap_end=True,
        knuckle_us=(0.14, 0.48, 0.78), knuckle_bump=0.065,
    ))

    # 7. RING FINGER — nestled tightly behind middle finger (no spidery gaps!)
    ring_pts = m([
        (-1.95, 0.40, -0.24),
        (-1.90, 0.96, -0.25),
        (-1.56, 1.46, -0.25),
        (-0.98, 1.64, -0.24),
        (-0.46, 1.48, -0.22),
        (-0.22, 1.28, -0.20),
    ])
    ring_radii = [
        (0.00, 0.154, 0.132),
        (0.30, 0.138, 0.120),
        (0.62, 0.122, 0.106),
        (0.86, 0.106, 0.092),
        (1.00, 0.082, 0.070),
    ]
    parts.append(sample_tube(
        ring_pts, ring_radii, count=820, role=2.0,
        contour_bias=0.32, cap_end=True,
        knuckle_us=(0.15, 0.48, 0.78), knuckle_bump=0.06,
    ))

    # 8. PINKY FINGER — outermost delicate small arc, hugging outer crest of ring finger
    pinky_pts = m([
        (-2.10, 0.22, -0.40),
        (-2.08, 0.72, -0.42),
        (-1.82, 1.18, -0.42),
        (-1.38, 1.42, -0.40),
        (-0.96, 1.42, -0.38),
        (-0.70, 1.32, -0.36),
    ])
    pinky_radii = [
        (0.00, 0.134, 0.116),
        (0.32, 0.120, 0.104),
        (0.64, 0.106, 0.092),
        (0.88, 0.092, 0.080),
        (1.00, 0.070, 0.060),
    ]
    parts.append(sample_tube(
        pinky_pts, pinky_radii, count=580, role=2.0,
        contour_bias=0.32, cap_end=True,
        knuckle_us=(0.16, 0.50, 0.80), knuckle_bump=0.055,
    ))

    # Merge parts
    pos = np.vstack([p["pos"] for p in parts]) * total_scale
    nrm = np.vstack([p["nrm"] for p in parts])
    rim = np.concatenate([p["rim"] for p in parts])
    role = np.concatenate([p["role"] for p in parts])
    alpha = np.concatenate([p["alpha"] for p in parts])
    return pos, nrm, rim, role, alpha


def build_inner_heart_aura(count=180):
    """
    Very sparse, whisper-soft drifting dust motes framing the outer halo of the
    hands — keeping the heart-shaped negative space pure, velvety, and razor clear
    for 'Anshu'.
    """
    r = RNG.uniform(1.85, 3.65, count)
    ang = RNG.random(count) * 2.0 * math.pi
    pos = np.column_stack([
        np.cos(ang) * r * 1.15,
        np.sin(ang) * r * 0.82 - 0.05,
        RNG.normal(-0.25, 0.75, count),
    ])
    n_k = len(pos)
    nrm = np.zeros((n_k, 3))
    nrm[:, 2] = 1.0
    rim = RNG.uniform(0.3, 0.8, n_k)
    role = np.full(n_k, 5.0)
    alpha = RNG.uniform(0.18, 0.45, n_k)
    return pos, nrm, rim, role, alpha


def build_anshu_calligraphy():
    """
    Craft an authentic, flowing handwritten calligraphy path for 'Anshu'
    in normalized coordinates centered around (0, 0), ready to render inside
    the heart negative space as living glowing stardust + delicate light ribbon.
    """
    def smooth_stroke(ctrl_pts, samples_per_seg=22):
        pts = np.asarray(ctrl_pts, dtype=np.float64)
        k = min(3, len(pts) - 1)
        tck, _ = splprep([pts[:, 0], pts[:, 1]], s=0.0, k=k)
        n = max(24, (len(pts) - 1) * samples_per_seg)
        u = np.linspace(0.0, 1.0, n)
        x, y = splev(u, tck)
        return [[round(float(a), 4), round(float(b), 4)] for a, b in zip(x, y)]

    # Hand-sculpted italic copperplate-inspired cursive 'Anshu'
    # x roughly spans [-1.05 .. +1.05], y spans [-0.35 .. +0.46]
    strokes = []

    # Capital A — sweeping upward flourish, curved peak, grounded right leg
    strokes.append(smooth_stroke([
        (-1.12, -0.14),
        (-1.06, -0.26),
        (-0.92, -0.24),
        (-0.76,  0.04),
        (-0.56,  0.38),
        (-0.46,  0.46),
        (-0.44,  0.32),
        (-0.47,  0.02),
        (-0.48, -0.20),
        (-0.38, -0.24),
        (-0.27, -0.10),
    ], 18))

    # Crossbar flourish for A — delicate undulating ribbon
    strokes.append(smooth_stroke([
        (-0.88, -0.02),
        (-0.68,  0.02),
        (-0.45,  0.05),
        (-0.30,  0.03),
    ], 14))

    # Cursive 'n'
    strokes.append(smooth_stroke([
        (-0.27, -0.10),
        (-0.20,  0.06),
        (-0.17,  0.12),
        (-0.20, -0.04),
        (-0.22, -0.19),
        (-0.14,  0.01),
        (-0.02,  0.12),
        ( 0.03,  0.04),
        (-0.01, -0.15),
        ( 0.05, -0.22),
        ( 0.14, -0.10),
    ], 14))

    # Cursive 's' — clear, unmistakable italic S-curve flowing into 'h'
    strokes.append(smooth_stroke([
        (0.14, -0.10),
        (0.24,  0.04),
        (0.32,  0.15),
        (0.28,  0.17),
        (0.22,  0.10),
        (0.30, -0.02),
        (0.36, -0.14),
        (0.28, -0.22),
        (0.19, -0.18),
        (0.24, -0.14),
        (0.35, -0.09),
        (0.43, -0.03),
    ], 14))

    # Cursive 'h' — graceful ascender loop
    strokes.append(smooth_stroke([
        (0.41, -0.04),
        (0.55,  0.18),
        (0.64,  0.42),
        (0.58,  0.46),
        (0.49,  0.28),
        (0.44, -0.04),
        (0.42, -0.21),
        (0.50,  0.00),
        (0.63,  0.12),
        (0.67,  0.02),
        (0.63, -0.16),
        (0.70, -0.22),
        (0.79, -0.08),
    ], 14))

    # Cursive 'u' — soft cup ending with a tender floating flourish
    strokes.append(smooth_stroke([
        (0.79, -0.08),
        (0.84,  0.10),
        (0.80, -0.10),
        (0.84, -0.21),
        (0.95, -0.16),
        (1.04,  0.06),
        (1.06,  0.11),
        (1.02, -0.10),
        (1.06, -0.21),
        (1.18, -0.15),
        (1.28, -0.04),
    ], 14))

    # Normalize center & scale cleanly
    all_pts = np.vstack([np.array(s) for s in strokes])
    min_xy = all_pts.min(axis=0)
    max_xy = all_pts.max(axis=0)
    cx, cy = (min_xy + max_xy) * 0.5
    span_x = max_xy[0] - min_xy[0]
    target_w = 1.68
    scale = target_w / span_x

    norm_strokes = []
    for s in strokes:
        norm_strokes.append([
            [round((p[0] - cx) * scale, 4), round((p[1] - cy) * scale, 4)]
            for p in s
        ])
    return norm_strokes


def save_binary(path, pos, rim, role, alpha):
    """
    Pack compact binary:
      Header: uint32 magic ('HND1'), uint32 count
      Body (count * 6 Float32 = 24 bytes/particle): x, y, z, rim, role, alpha
    """
    n = len(pos)
    data = np.empty((n, 6), dtype=np.float32)
    data[:, 0:3] = pos.astype(np.float32)
    data[:, 3] = rim.astype(np.float32)
    data[:, 4] = role.astype(np.float32)
    data[:, 5] = alpha.astype(np.float32)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(b"HND1")
        f.write(struct.pack("<I", n))
        f.write(data.tobytes())
    return os.path.getsize(path)


def render_verification(pos, rim, role, anshu_strokes, out_path):
    fig = plt.figure(figsize=(16, 6.2), facecolor="#09050B")

    def colorize(r_arr, rim_arr):
        # Romantic palette: ivory core, rose gold, soft blush pink, champagne gold
        cols = np.zeros((len(r_arr), 3))
        for i, (r, rm) in enumerate(zip(r_arr, rim_arr)):
            if r == 5.0:  # inner heart magic rim
                cols[i] = [1.0, 0.90, 0.78]
            elif r == 1.0 or r == 3.0:  # index & thumb framing heart
                cols[i] = [
                    0.96 + 0.04 * rm,
                    0.66 + 0.28 * rm,
                    0.68 + 0.24 * rm,
                ]
            elif r == 2.0:  # other fingers
                cols[i] = [
                    0.92 + 0.07 * rm,
                    0.56 + 0.28 * rm,
                    0.64 + 0.22 * rm,
                ]
            else:  # palm / wrist
                cols[i] = [
                    0.86 + 0.12 * rm,
                    0.62 + 0.24 * rm,
                    0.58 + 0.22 * rm,
                ]
        return np.clip(cols, 0, 1)

    cols = colorize(role, rim)

    # 1. Front View (Hero Camera) + Anshu calligraphy inside heart
    ax1 = fig.add_subplot(1, 3, 1, facecolor="#09050B")
    ax1.scatter(pos[:, 0], pos[:, 1], s=1.05 + rim * 1.9, c=cols, alpha=0.62, edgecolors="none")
    for s in anshu_strokes:
        sa = np.array(s) * 0.88
        ax1.plot(sa[:, 0], sa[:, 1] + 0.08, color="#FFF6EC", linewidth=2.0, alpha=0.96)
    ax1.set_title("Front View (Hero Hands + 'Anshu')", color="#FFF6EC", fontsize=11)
    ax1.set_aspect("equal")
    ax1.set_xlim(-3.4, 3.4)
    ax1.set_ylim(-2.6, 2.3)
    ax1.axis("off")

    # 2. 3/4 Perspective Tilt (verify real 3D finger separation & depth)
    ax2 = fig.add_subplot(1, 3, 2, facecolor="#09050B")
    yaw = math.radians(32)
    pitch = math.radians(10)
    x1 = pos[:, 0] * math.cos(yaw) + pos[:, 2] * math.sin(yaw)
    z1 = -pos[:, 0] * math.sin(yaw) + pos[:, 2] * math.cos(yaw)
    y2 = pos[:, 1] * math.cos(pitch) - z1 * math.sin(pitch)
    ax2.scatter(x1, y2, s=0.7 + rim * 1.8, c=cols, alpha=0.65, edgecolors="none")
    ax2.set_title("3/4 View (32° Yaw Depth Check)", color="#FFF6EC", fontsize=11)
    ax2.set_aspect("equal")
    ax2.set_xlim(-3.2, 3.2)
    ax2.set_ylim(-2.6, 2.3)
    ax2.axis("off")

    # 3. Top-Down View (verify clean Z layering of index/middle/ring/pinky)
    ax3 = fig.add_subplot(1, 3, 3, facecolor="#09050B")
    ax3.scatter(pos[:, 0], pos[:, 2], s=0.7 + rim * 1.8, c=cols, alpha=0.65, edgecolors="none")
    ax3.set_title("Top-Down View (Finger Z-Stacking)", color="#FFF6EC", fontsize=11)
    ax3.set_aspect("equal")
    ax3.set_xlim(-3.4, 3.4)
    ax3.set_ylim(-1.1, 0.9)
    ax3.axis("off")

    plt.tight_layout(pad=0.6)
    plt.savefig(out_path, dpi=150, facecolor="#09050B")
    plt.close(fig)


def main():
    lh = build_single_hand(side=-1.0, total_scale=1.0)
    rh = build_single_hand(side=+1.0, total_scale=1.0)
    aura = build_inner_heart_aura(count=850)

    pos = np.vstack([lh[0], rh[0], aura[0]])
    nrm = np.vstack([lh[1], rh[1], aura[1]])
    rim = np.concatenate([lh[2], rh[2], aura[2]])
    role = np.concatenate([lh[3], rh[3], aura[3]])
    alpha = np.concatenate([lh[4], rh[4], aura[4]])

    # Shuffle deterministically so taking any prefix [0..K] for Lite/Balanced/Cinema tiers
    # preserves EVERY part of BOTH hands + fingers evenly!
    perm = RNG.permutation(len(pos))
    pos, nrm, rim, role, alpha = pos[perm], nrm[perm], rim[perm], role[perm], alpha[perm]

    # Center vertically around heart optical center
    pos[:, 1] -= 0.02

    anshu_strokes = build_anshu_calligraphy()

    bin_path = os.path.join("public", "assets", "heart-hands.bin")
    byte_len = save_binary(bin_path, pos, rim, role, alpha)

    meta = {
        "count": int(len(pos)),
        "stride": 6,
        "format": "float32[x,y,z,rim,role,alpha]",
        "bytes": byte_len,
        "bounds": {
            "min": [round(float(v), 3) for v in pos.min(axis=0)],
            "max": [round(float(v), 3) for v in pos.max(axis=0)],
        },
        "heartCenter": [0.0, 0.06, 0.12],
    }
    with open(os.path.join("public", "assets", "heart-hands.meta.json"), "w") as f:
        json.dump(meta, f, indent=2)

    with open(os.path.join("public", "assets", "anshu-script.json"), "w") as f:
        json.dump({"strokes": anshu_strokes}, f)

    render_verification(pos, rim, role, anshu_strokes, os.path.join("scripts", "verify_hands.png"))
    print(f"Generated {len(pos)} particles -> {bin_path} ({byte_len/1024:.1f} KB)")
    print(f"Bounds: {meta['bounds']}")


if __name__ == "__main__":
    main()
