# AGENT.md — Stereo Vision: Calibration & Dense 3D Reconstruction

This project is a **stereo vision** pipeline. Given a rectified left/right image pair from a stereo rig, your code must output a **dense 3D reconstruction** (XYZ per pixel) plus a **certainty weight** per pixel.

The implementation work is **mainly in**:

- `calibration.py`
- `stereo_3d_recon.py`

---

## Hard requirements (non‑negotiable)

### Score target
- **Must obtain an Evaluation Score > 0.739 on the hidden test set.**

### Runtime limit
- **Speed matters**: if your reconstruction takes **longer than 15 seconds** (per scene) the server assigns a **score of 0**.

### Dependency limit
- **Do not add any new external packages**.
- Use **only the packages already imported** in the provided starter files/notebook.
  - Safest rule: **do not add new imports** in `calibration.py` or `stereo_3d_recon.py`.

### Units and outputs
- **All metric computations assume Z is in millimeters.**
- The reconstruction output must include both:
  - a **dense Z (depth) image** (implicitly as `points3d[:,:,2]`)
  - a **certainty map** `w` with values in **[0, 1]** (`points3d[:,:,3]`)

---

## Problem setup and math (rectified stereo)

### Rectified stereo geometry used in this assignment
The rig is rectified and aligned so that corresponding pixels share the same vertical coordinate:

- **Correspondence constraint:** `v_left == v_right` (epipolar lines are horizontal)

The given (assignment-specific) projection equations are:

\[
\text{Left:}\quad u_l = f k_x \frac{X}{Z} + o_x,\quad v_l = f k_y \frac{Y}{Z} + o_y
\]
\[
\text{Right:}\quad u_r = f k_x \frac{X-b}{Z} + o_x,\quad v_r = f k_y \frac{Y}{Z} + o_y
\]

Where:
- \(f\) is focal length in **mm**
- \(k_x,k_y\) are **pixels per mm**
- \(o_x,o_y\) are principal point offsets in **pixels**
- \(b\) is the stereo **baseline** in **mm**
- \((X,Y,Z)\) are 3D coordinates in **mm**

### Depth from disparity
Define disparity:

\[
d = u_l - u_r
\]

Subtracting the two u-equations gives:

\[
d = f k_x \frac{b}{Z}
\quad\Rightarrow\quad
Z = \frac{f k_x b}{d}
\]

**Physical constraint:** \(Z > 0 \Rightarrow d > 0\).  
So for valid correspondences you should only consider **\(u_r < u_l\)**.

Then recover:

\[
X = \frac{(u_l - o_x) Z}{f k_x},\qquad
Y = \frac{(v - o_y) Z}{f k_y}
\]

---

## Mapping to “standard” camera model (OpenCV calib3d reference)

OpenCV describes the pinhole camera model as:

\[
s\,p = A [R|t] P_w
\]

with intrinsic matrix \(A\) (often written \(K\)) containing \(f_x,f_y,c_x,c_y\). In this assignment’s notation:

- \(f_x = f k_x\)
- \(f_y = f k_y\)
- \(c_x = o_x\)
- \(c_y = o_y\)

This matches the common formulation shown in OpenCV’s **calib3d** documentation.

---

## What you must implement

## 1) `calibration.py`

### Provided inputs
- `calib_dict`: dictionary of known camera parameters (some internal + offsets, some sensor/image size metadata).
- `calib_points`: a dataframe of calibration correspondences, each row contains:
  - `ul [px]`, `vl [px]`, `ur [px]`, `vr [px]` (pixel measurements)
  - `X [mm]`, `Y [mm]`, `Z [mm]` (ground truth 3D locations)

### Task 1A — `compute_kx_ky(calib_dict)`
Fill in the formulas for pixels-per-mm:

Typical choices depending on what keys exist in `calib_dict`:

- If sensor size is known:
  - \(k_x = \dfrac{\text{image_width_px}}{\text{sensor_width_mm}}\)
  - \(k_y = \dfrac{\text{image_height_px}}{\text{sensor_height_mm}}\)

- If pixel pitch is known:
  - \(k_x = \dfrac{1}{\text{pixel_width_mm}}\)
  - \(k_y = \dfrac{1}{\text{pixel_height_mm}}\)

✅ **Requirement:** Use only values already inside `calib_dict` (no extra data sources).

---

### Task 1B — `estimate_f_b(calib_dict, calib_points)`
Estimate **focal length \(f\)** and **baseline \(b\)** from provided 3D–2D correspondences.

#### Robust estimation strategy (recommended)
1) Read known constants:
   - `kx, ky, ox, oy` from `calib_dict` (and `kx,ky` you computed)
2) Estimate \(f\) using **least squares** from left camera equations:

From left u-equation:
\[
(u_l-o_x)Z = f k_x X
\]

From left v-equation:
\[
(v_l-o_y)Z = f k_y Y
\]

These are linear in \(f\). Stack all valid rows (where the denominator isn’t ~0), solve:

\[
a_i f \approx b_i
\quad\Rightarrow\quad
f = \frac{\sum_i a_i b_i}{\sum_i a_i^2}
\]

Where for each row you can contribute one or both of:
- \(a=k_x X,\ b=(u_l-o_x)Z\)
- \(a=k_y Y,\ b=(v_l-o_y)Z\)

3) Estimate \(b\) using disparity:
\[
b_i = \frac{(u_l-u_r)Z}{f k_x}
\]
Use a robust aggregate (median / trimmed mean) to reduce outliers.

#### Pseudocode
```text
function estimate_f_b(calib_dict, calib_points):
    kx, ky = calib_dict["kx"], calib_dict["ky"]
    ox, oy = calib_dict["ox"], calib_dict["oy"]

    # --- estimate f via LS on (u,v) equations ---
    A = [] ; B = []
    for each row:
        ul, vl, ur, vr, X, Y, Z = row
        if abs(X) > eps:
            A.append(kx * X)
            B.append((ul - ox) * Z)
        if abs(Y) > eps:
            A.append(ky * Y)
            B.append((vl - oy) * Z)
    f = (A^T B) / (A^T A)

    # --- estimate baseline b from disparity ---
    b_samples = []
    for each row:
        d = ul - ur
        if d > 0:
            b_samples.append(d * Z / (f * kx))
    b = robust_statistic(b_samples)

    return f, b
```

✅ **Validation hint:** For the provided validation scene the ground truth is approximately  
`f = 35 mm`, `b = 100 mm`.

---

## 2) `stereo_3d_recon.py`

This file contains **three core tasks**.

---

### Task 2 — `triangulate(u_left, u_right, v, calib_dict)`
Implement analytic triangulation for the given rectified stereo geometry.

#### Requirements
- Must accept scalar or vectorized inputs (depending on how your starter code is written).
- Must return \((X,Y,Z)\) in **mm**.
- Must be consistent with the test `test_triangulation(calib_dict, calib_points, triangulation_fn=triangulate)`.

#### Pseudocode (vectorized-friendly)
```text
function triangulate(u_l, u_r, v, calib_dict):
    fx = calib_dict["f"] * calib_dict["kx"]   # in px
    fy = calib_dict["f"] * calib_dict["ky"]   # in px
    ox, oy = calib_dict["ox"], calib_dict["oy"]
    b = calib_dict["b"]

    d = u_l - u_r
    d = max(d, eps)           # avoid division by zero
    Z = fx * b / d            # mm

    X = (u_l - ox) * Z / fx   # mm
    Y = (v   - oy) * Z / fy   # mm
    return X, Y, Z
```

---

### Task 3 — `compute_ncc(img_l, img_r, p)`
Implement **Normalized Cross-Correlation (NCC)** between patches for correspondence search.

#### NCC definition (per assignment)
For a patch neighborhood \(\Delta\) around pixels \(p_L,p_R\):

\[
NCC(p_L,p_R)=\frac{1}{|\Delta|\sigma_L\sigma_R}
\sum_{dp_i\in\Delta}\left[I_L(p_L+dp_i)-\mu_L\right]
\left[I_R(p_R+dp_i)-\mu_R\right]
\]

#### Efficient implementation requirement (important for speed)
Use the “NCC as matrix multiplication” trick:

- Extract standardized patches into matrices \(P_L,P_R\) of shape \((W,\ C p^2)\) per row.
- Then NCC for a row is:
\[
\text{NCC\_row} = P_L P_R^T
\]
- Batch across rows using `np.matmul` on `(H, W, D) @ (H, D, W)` to get `(H, W, W)`.

#### Expected output
Return a correlation volume:
- `corr.shape == (H, W, W)`
- `corr[v, u_l, u_r] = NCC( (v,u_l), (v,u_r) )`

This is used by `test_ncc(compute_ncc)` and by the plotting helper.

---

### Task 4 — `Stereo3dReconstructor.recon_scene_3d(img_l, img_r, calib_dict)`
This is the **final pipeline**.

#### Required output format
Return `points3d` with:

- `points3d.shape == (H, W, 4)`
- `points3d[:, :, 0]` = X (mm)
- `points3d[:, :, 1]` = Y (mm)
- `points3d[:, :, 2]` = Z (mm)  **(this is the “distance image”)**
- `points3d[:, :, 3]` = certainty weight `w` in **[0, 1]**

The notebook visualizes:
- `points3d[:,:,2]` as reconstructed depth
- `points3d[:,:,3]` as certainty

#### Correspondence search logic (recommended)
For each row `v` and each pixel `u_l`:
1. Consider only candidates with **positive disparity**:
   - `u_r < u_l`  (ensures Z > 0)
2. Optionally enforce disparity bounds from expected depth range:
   - \(d_{\min} = \frac{f k_x b}{Z_{\max}}\)
   - \(d_{\max} = \frac{f k_x b}{Z_{\min}}\)
3. Choose `u_r* = argmax NCC(v, u_l, u_r)` over feasible candidates.
4. Triangulate `(X,Y,Z)` from `(u_l,u_r*,v)`.

#### Certainty / weight computation (important for score > 0.739)
The evaluation score averages:
- unweighted \(R^2\) on inverse depth \(1/Z\)
- weighted \(R^2\) on inverse depth with weights \(w\in[0,1]\)

So you should output higher weights when your matches are reliable.

Good weight heuristics (all feasible without new packages):
- **Peak NCC value** (mapped to [0,1]):  
  `w = clip((best_ncc + 1) / 2, 0, 1)`
- **Uniqueness margin / ratio** between best and second best match:
  - `w = clip(best_ncc - second_best_ncc, 0, 1)`
  - or `w = clip((best_ncc - second_best_ncc) / (1 - second_best_ncc + eps), 0, 1)`
- **Left-right consistency check**:
  - If `u_l -> u_r*` and matching back gives inconsistent disparity, reduce `w`.

#### Pseudocode (high-level)
```text
function recon_scene_3d(img_l, img_r, calib_dict):
    # 1) correlation volume
    corr = compute_ncc(img_l, img_r, p)

    # 2) for each (v,u_l): choose best u_r among feasible candidates (u_r < u_l)
    for each row v:
        for each col u_l:
            candidates = corr[v, u_l, 0:u_l]          # enforce d>0
            u_r_star = argmax(candidates)

            # compute confidence
            best = candidates[u_r_star]
            second = second_best(candidates)
            w = confidence(best, second)

            # triangulate
            X,Y,Z = triangulate(u_l, u_r_star, v, calib_dict)

            # handle invalid / numerical issues
            if Z is not finite or Z <= 0:
                Z = small_positive
                w = 0

            store [X,Y,Z,w]
    return points3d
```

---

## Practical tips to hit > 0.739

- Use **vectorization** as much as possible.
- Use **color patches** (C=3) in NCC if the starter utilities support it; it often improves matching.
- Apply **positive-disparity constraint** (`u_r < u_l`) everywhere.
- Restrict disparity search range using plausible Z bounds (from `calib_points` statistics or prior).
- Improve weights (certainty) using **peak sharpness** and/or **consistency checks**.
- Avoid pathological Z values:
  - never output Z ≤ 0
  - never divide by zero disparity
- Keep runtime under 15s:
  - avoid nested Python loops over all (H,W,W)
  - use batched matrix multiplication (`np.matmul`) and row-wise reductions.

---

## Submission packaging

The notebook’s submission step copies exactly:
- `calibration.py`
- `extract_patches.py`
- `stereo_3d_recon.py`

So your final code must run when imported (no notebook state, no drive paths, no interactive globals).

---

## Sanity checklist before submitting

- [ ] `compute_kx_ky()` returns correct pixels-per-mm values from `calib_dict`
- [ ] `estimate_f_b()` returns reasonable `f` and `b` (≈ 35mm, 100mm on validation)
- [ ] `triangulate()` passes `test_triangulation(...)`
- [ ] `compute_ncc()` passes `test_ncc(...)` and is fast enough
- [ ] `recon_scene_3d()` returns `(H,W,4)` with `w ∈ [0,1]`
- [ ] Runtime < 15s/scene
- [ ] No new imports added
- [ ] Validation score is comfortably above **0.739** to allow test-set variance
