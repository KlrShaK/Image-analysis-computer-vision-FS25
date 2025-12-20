import numpy as np


def compute_kx_ky(calib_dict):
    """
    Given a calibration dictionary, compute kx and ky (in units of [px/mm]).
    
    kx -> Number of pixels per millimeter in x direction (ie width)
    ky -> Number of pixels per millimeter in y direction (ie height)
    """
    # Prefer pixel pitch if available, otherwise fall back to image/sensor sizes
    if 'pixel_width_mm' in calib_dict and 'pixel_height_mm' in calib_dict:
        kx = 1.0 / calib_dict['pixel_width_mm']
        ky = 1.0 / calib_dict['pixel_height_mm']
        return kx, ky

    # Handle common naming variants for image and sensor sizes
    width_px = calib_dict.get('image_width_px', calib_dict.get('width'))
    height_px = calib_dict.get('image_height_px', calib_dict.get('height'))
    sensor_w = calib_dict.get('sensor_width_mm', calib_dict.get('aperture_w'))
    sensor_h = calib_dict.get('sensor_height_mm', calib_dict.get('aperture_h'))

    if width_px is None or height_px is None or sensor_w is None or sensor_h is None:
        raise KeyError("Calibration dictionary missing required entries to compute kx, ky")

    kx = width_px / sensor_w
    ky = height_px / sensor_h

    return kx, ky


def estimate_f_b(calib_dict, calib_points, n_points=None):
    """
    Estimate focal lenght f and baseline b from provided calibration points.

    Note:
    In real life multiple points are useful for calibration - in case there are erroneous points.
    Here, this is not the case. It's OK to use a single point to estimate f, b.
    
    Parameters
    ----------
        calib_dict: dict
            Incomplete calibaration dictionary
        calib_points: pd.DataFrame
            Calibration points provided with data. (Units are given in [mm])
        n_points: int
            Number of points used for estimation
        
    Returns
    -------
        f: float
            Focal lenght [mm]
        b: float
            Baseline [mm]
    """
    # Choose n_points from DataFrame
    if n_points is not None:
        calib_points = calib_points.head(n_points)
    else: 
        n_points = len(calib_points)

    # Handle naming variants for principal point
    ox = calib_dict.get('ox', calib_dict.get('o_x'))
    oy = calib_dict.get('oy', calib_dict.get('o_y'))
    if ox is None or oy is None:
        raise KeyError("Calibration dictionary missing principal point offsets (ox/oy)")

    kx, ky = calib_dict['kx'], calib_dict['ky']

    # Extract calibration points as NumPy arrays
    ul = np.array(calib_points['ul [px]'], dtype=float)
    vl = np.array(calib_points['vl [px]'], dtype=float)
    ur = np.array(calib_points['ur [px]'], dtype=float)
    X = np.array(calib_points['X [mm]'], dtype=float)
    Y = np.array(calib_points['Y [mm]'], dtype=float)
    Z = np.array(calib_points['Z [mm]'], dtype=float)

    # --- Estimate focal length f via least squares ---
    eps = 1e-9
    A_terms = []
    B_terms = []

    mask_x = np.abs(X) > eps
    if np.any(mask_x):
        A_terms.append(kx * X[mask_x])
        B_terms.append((ul[mask_x] - ox) * Z[mask_x])

    mask_y = np.abs(Y) > eps
    if np.any(mask_y):
        A_terms.append(ky * Y[mask_y])
        B_terms.append((vl[mask_y] - oy) * Z[mask_y])

    if not A_terms:
        raise ValueError("Insufficient calibration data to estimate focal length")

    A = np.concatenate(A_terms)
    B = np.concatenate(B_terms)

    denom = np.dot(A, A)
    f = np.dot(A, B) / denom if denom > eps else 0.0

    # --- Estimate baseline b from disparity statistics ---
    disparity = ul - ur
    mask_disp = disparity > eps
    b_samples = disparity[mask_disp] * Z[mask_disp] / (f * kx + eps)

    if b_samples.size == 0:
        raise ValueError("Insufficient positive disparity samples to estimate baseline")

    b = float(np.median(b_samples))

    return float(f), b
