import numpy as np

from kmeans import (
    compute_distance,
    kmeans_fit,
    kmeans_predict_idx,
    kNN,
)

from extract_patches import extract_patches


class ImageSegmenter:
    def __init__(
        self,
        mode='kmeans',
        k_fg=4,
        k_bg=7,
        use_xy=True,
        xy_weight=0.75,
        use_patches=False,
        patch_size=3,
        patch_weight=0.15,
        kmeans_max_iter=100,
        kmeans_tol=1e-4,
        use_smoothing=True,
        smoothing_iters=5, #5
        smoothing_kernel=7 #5
    ):
        """ Feel free to add any hyper-parameters to the ImageSegmenter.
            
            But note:
            For the final submission the default hyper-parameteres will be used.
            In particular the segmetation will likely crash, if no defaults are set.
        """
        self.mode = mode

        self.k_fg = k_fg
        self.k_bg = k_bg
        self.use_xy = use_xy
        self.xy_weight = xy_weight
        self.use_patches = use_patches
        self.patch_size = patch_size
        self.patch_weight = patch_weight
        self.kmeans_max_iter = kmeans_max_iter
        self.kmeans_tol = kmeans_tol
        self.use_smoothing = use_smoothing
        self.smoothing_iters = smoothing_iters
        self.smoothing_kernel = smoothing_kernel

        # During evaluation, this will be replaced by a generator with different
        # random seeds. Use this generator, whenever you require random numbers,
        # otherwise your score might be lower due to stochasticity
        self.rng = np.random.default_rng(42)
        
    def extract_features_(self, sample_dd):
        """ Extract features from the RGB image """
        
        img = sample_dd['img'].astype(float) / 255.0
        H, W, C = img.shape

        feat_list = [img]

        if self.use_xy:
            y_coords, x_coords = np.meshgrid(
                np.linspace(0.0, 1.0, H),
                np.linspace(0.0, 1.0, W),
                indexing="ij"
            )
            xy_feat = np.stack([y_coords, x_coords], axis=2) * self.xy_weight
            feat_list.append(xy_feat)

        if self.use_patches:
            # Patch features give local context; keep small weight to avoid dominating colour
            patches = extract_patches(img, self.patch_size) * self.patch_weight
            feat_list.append(patches)

        features = np.concatenate(feat_list, axis=2)
        return features.reshape(-1, features.shape[2])
    
    def segment_image_dummy(self, sample_dd):
        return sample_dd['scribble_fg']

    def segment_image_kmeans(self, sample_dd):
        """ Segment images using k means """
        H, W, C = sample_dd['img'].shape
        features = self.extract_features_(sample_dd)

        scribble_fg = sample_dd["scribble_fg"]
        scribble_bg = sample_dd["scribble_bg"]

        if scribble_fg.ndim == 3:
            scribble_fg = scribble_fg[..., 0]
        if scribble_bg.ndim == 3:
            scribble_bg = scribble_bg[..., 0]

        fg_mask = (scribble_fg == 255).reshape(-1)
        bg_mask = (scribble_bg == 255).reshape(-1)

        # Fallback if scribbles are missing
        if not fg_mask.any() or not bg_mask.any():
            base_mask = (scribble_fg == 255)
            if bg_mask.any():
                base_mask[scribble_bg == 255] = False
            return base_mask.astype(bool)

        fg_feats = features[fg_mask]
        bg_feats = features[bg_mask]

        k_fg = max(1, min(self.k_fg, len(fg_feats)))
        k_bg = max(1, min(self.k_bg, len(bg_feats)))

        fg_centroids = kmeans_fit(
            fg_feats, k=k_fg, rng=self.rng, n_iter=self.kmeans_max_iter, tol=self.kmeans_tol
        )
        bg_centroids = kmeans_fit(
            bg_feats, k=k_bg, rng=self.rng, n_iter=self.kmeans_max_iter, tol=self.kmeans_tol
        )

        train_data = np.vstack([fg_centroids, bg_centroids])
        train_labels = np.concatenate([
            np.ones(k_fg, dtype=int),
            np.zeros(k_bg, dtype=int)
        ])

        pred_labels = kNN(train_data, train_labels, features, k=1)
        mask_pred = pred_labels.reshape(H, W).astype(bool)

        # Enforce scribble constraints explicitly
        mask_pred[scribble_bg == 255] = False
        mask_pred[scribble_fg == 255] = True

        if self.use_smoothing and self.smoothing_kernel > 1:
            mask_pred = self._smooth_mask(mask_pred)
            # Re-impose scribbles after smoothing
            mask_pred[scribble_bg == 255] = False
            mask_pred[scribble_fg == 255] = True

        return mask_pred

    def _smooth_mask(self, mask):
        """Apply a small majority filter using neighbor counts to reduce isolated pixels."""
        kernel = self.smoothing_kernel
        if kernel % 2 == 0:
            return mask  # keep unchanged if kernel is even by mistake

        out = mask
        for _ in range(self.smoothing_iters):
            neigh_sum = np.zeros_like(out, dtype=np.int32)
            half = kernel // 2
            offsets = range(-half, half + 1)
            for dy in offsets:
                for dx in offsets:
                    neigh_sum += np.roll(np.roll(out, dy, axis=0), dx, axis=1)
            out = neigh_sum >= ((kernel * kernel) // 2 + 1)
        return out

    def segment_image(self, sample_dd):
        """ Feel free to add other methods """
        if self.mode == 'dummy':
            return self.segment_image_dummy(sample_dd)
        
        elif self.mode == 'kmeans':
            return self.segment_image_kmeans(sample_dd)
        
        else:
            raise ValueError(f"Unknown mode: {self.mode}")
