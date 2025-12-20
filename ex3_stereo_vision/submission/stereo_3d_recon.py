import numpy as np

from calibration import compute_kx_ky, estimate_f_b
from extract_patches import extract_patches


def triangulate(u_left, u_right, v, calib_dict):
    """
    Triangulate (determine 3D world coordinates of) a set of points given their projected coordinates in two images.
    These equations are according to the simple setup, where C' = (b, 0, 0)

    Parameters
    ----------
        u_left: NumPy array of shape (num_points,)
            Projected u-coordinates of the 3D-points in the left image
        u_right: NumPy array of shape (num_points,)
            Projected u-coordinates of the 3D-points in the right image
        v: NumPy array of shape (num_points,)
            Projected v-coordinates of the 3D-points (same for both images)
        calib_dict: dict
            Dict containing complete set of camera parameters.
            (Expected to contain kx, ky, f, b)
    
    Returns
    -------
        NumPy array of shape (num_points, 3):
            Triangulated 3D coordinates of the input - in units of [mm]
    """
    u_left = np.asarray(u_left, dtype=float)
    u_right = np.asarray(u_right, dtype=float)
    v = np.asarray(v, dtype=float)

    fx = calib_dict['f'] * calib_dict['kx']
    fy = calib_dict['f'] * calib_dict['ky']
    b = calib_dict['b']
    ox = calib_dict.get('ox', calib_dict.get('o_x', 0.0))
    oy = calib_dict.get('oy', calib_dict.get('o_y', 0.0))

    disparity = u_left - u_right
    disparity = np.maximum(disparity, 1e-9)  # avoid division by zero

    Z = fx * b / disparity
    X = (u_left - ox) * Z / fx
    Y = (v - oy) * Z / fy

    return np.stack([X, Y, Z], axis=-1)


def compute_ncc(img_l, img_r, p):
    """
    Calculate normalized cross-correlation (NCC) between patches at the same row in two images.
    
    The regions near the boundary of the image, where the patches go out of image, are ignored.
    That is, for an input image, "p" number of rows and columns will be ignored on each side.

    For input images of size (H, W, C), the output will be an array of size (H - 2*p, W - 2*p, W - 2*p)

    Parameters
    ----------
        img_l: NumPy array of shape (H, W, C)
            Left image
        img_r: NumPy array of shape (H, W, C)
            Right image
        p: int
            Defines square neighborhood. Patch-size is (2*p+1, 2*p+1)
                              
    Returns
    -------
        NumPy array of shape (H - 2*p, W - 2*p, W - 2*p):
        The value output[r, c_l, c_r] denotes the NCC between the patch centered at (r + p, c_l + p) 
        in the left image and the patch centered at  (r + p, c_r + p) at the right image.
    """

    img_l = np.asarray(img_l)
    img_r = np.asarray(img_r)
    assert img_l.shape == img_r.shape, "Shape mismatch."

    # Allow grayscale inputs by adding a singleton channel dimension
    if img_l.ndim == 2:
        img_l = img_l[:, :, None]
        img_r = img_r[:, :, None]
    assert img_l.ndim == 3, f"Expected 3 dimensional input. Got {img_l.shape}"
    
    H, W, C = img_l.shape

    # Extract patches - patches_l/r are NumPy arrays of shape H, W, C * (2*p+1)**2
    patches_l = extract_patches(img_l, 2*p+1)
    patches_r = extract_patches(img_r, 2*p+1)

    # Ignore boundaries before heavy computation
    patches_l = patches_l[p:H-p, p:W-p, :]
    patches_r = patches_r[p:H-p, p:W-p, :]
    H_valid, W_valid, _ = patches_l.shape
    
    # Standardize each patch
    mean_l = patches_l.mean(axis=-1, keepdims=True)
    mean_r = patches_r.mean(axis=-1, keepdims=True)
    std_l = patches_l.std(axis=-1, keepdims=True) + 1e-8
    std_r = patches_r.std(axis=-1, keepdims=True) + 1e-8

    patches_l = (patches_l - mean_l) / std_l
    patches_r = (patches_r - mean_r) / std_r
    
    # Compute correlation (using matrix multiplication) - corr will be of shape H_valid, W_valid, W_valid
    corr = np.matmul(patches_l, np.transpose(patches_r, (0, 2, 1)))
    corr /= patches_l.shape[-1]
    
    return corr


class Stereo3dReconstructor:
    def __init__(self, p=5, w_mode='none'):
        """
        Feel free to add hyper parameters here, but be sure to set defaults
        
        Args:
            p       ... Patch size for NCC computation
            w_mode  ... Weighting mode. I.e. method to compute certainty scores
        """
        self.p = p
        self.w_mode = w_mode

    def fill_calib_dict(self, calib_dict, calib_points):
        """ Fill missing entries in calib dict - nothing to do here """
        calib_dict['kx'], calib_dict['ky'] = compute_kx_ky(calib_dict)
        calib_dict['f'], calib_dict['b'] = estimate_f_b(calib_dict, calib_points)
        
        return calib_dict

    def recon_scene_3d(self, img_l, img_r, calib_dict):
        """
        Compute point correspondences for two images and perform 3D reconstruction.

        Parameters
        ----------
            img_l: NumPy array of shape (H, W, C)
                Left image
            img_r: NumPy array of shape (H, W, C)
                Right image
            calib_dict: dict
                Dict containing complete set of camera parameters.
                (Expected to contain kx, ky, f, b)
        
        Returns
        -------
            NumPy array of shape (H, W, 4):
                Array containing the re-constructed 3D world coordinates for each pixel in the left image.
                Boundary points - which are not well defined for NCC - may be padded with 0s.
                4th dimension holds the certainties.
        """

        assert img_l.ndim == 3, f"Expected 3 dimensional input. Got {img_l.shape}"
        assert img_l.shape == img_r.shape, "Shape mismatch."
        
        H, W, C = img_l.shape

        # Keep aliases for principal points if different keys are provided
        if 'ox' not in calib_dict and 'o_x' in calib_dict:
            calib_dict['ox'] = calib_dict['o_x']
        if 'oy' not in calib_dict and 'o_y' in calib_dict:
            calib_dict['oy'] = calib_dict['o_y']

        p = self.p

        # 1) Correlation volume (only valid region is returned)
        corr = compute_ncc(img_l, img_r, p)
        H_valid, W_valid, _ = corr.shape

        # 2) Enforce positive disparity: u_r < u_l
        valid_mask = np.tril(np.ones((W_valid, W_valid), dtype=bool), k=-1)
        masked_corr = np.where(valid_mask, corr, -np.inf)

        best_idx = masked_corr.argmax(axis=2)
        best_val = np.take_along_axis(masked_corr, best_idx[..., None], axis=2).squeeze(-1)

        second_corr = masked_corr.copy()
        np.put_along_axis(second_corr, best_idx[..., None], -np.inf, axis=2)
        second_val = np.max(second_corr, axis=2)

        # Replace invalid values before computing weights
        best_val = np.where(np.isfinite(best_val), best_val, -1.0)
        second_val = np.where(np.isfinite(second_val), second_val, -1.0)

        # 3) Confidence / weight map in [0, 1]
        eps = 1e-8
        peak = np.clip((best_val + 1.0) / 2.0, 0.0, 1.0)
        margin = np.clip((best_val - second_val) / (1.0 - second_val + eps), 0.0, 1.0)
        w_valid = peak * margin

        # 4) Triangulate best matches
        u_l_grid = np.broadcast_to(np.arange(W_valid)[None, :] + p, (H_valid, W_valid))
        u_r_grid = best_idx + p
        v_grid = np.broadcast_to(np.arange(H_valid)[:, None] + p, (H_valid, W_valid))

        xyz = triangulate(u_l_grid, u_r_grid, v_grid, calib_dict)

        # Handle invalid disparities (no feasible match)
        invalid = ~np.isfinite(best_val)
        if np.any(invalid):
            xyz[invalid] = 0.0
            w_valid[invalid] = 0.0

        # Avoid non-positive depth values
        bad_depth = (xyz[..., 2] <= 0) | ~np.isfinite(xyz[..., 2])
        if np.any(bad_depth):
            xyz[bad_depth, 2] = 1e-6
            w_valid[bad_depth] = 0.0

        points3d = np.zeros((H, W, 4))
        points3d[p:H-p, p:W-p, 0:3] = xyz
        points3d[p:H-p, p:W-p, 3] = np.clip(w_valid, 0.0, 1.0)

        return points3d
