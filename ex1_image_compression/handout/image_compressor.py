import numpy as np

class ImageCompressor:
    """
      This class is responsible to
          1. Learn the codebook given the training images
          2. Compress an input image using the learnt codebook
    """
    def __init__(self):
        """
        Feel free to add any number of parameters here.
        But be sure to set default values. Those will be used on the evaluation server
        """
        self.dtype = np.float16
        self.spatial_shape = (96, 96, 3)
        self.num_components = 16
        self.mean_flat = None
        self.components = None

    def _quantize_to_palette(self, img):
        # Light denoising: snap each pixel to the nearest of the four known colors.
        palette = np.array(
            [
                [255.0, 255.0, 255.0],  # white
                [0.0, 0.0, 0.0],        # black
                [212.0, 50.0, 48.0],    # red
                [61.0, 137.0, 68.0],    # green
            ],
            dtype=np.float32,
        )
        flat = img.reshape(-1, 3).astype(np.float32)
        dists = ((flat[:, None, :] - palette[None, :, :]) ** 2).sum(axis=2)
        labels = np.argmin(dists, axis=1)
        quantized = palette[labels]
        return quantized.reshape(img.shape)

    def get_codebook(self):
        """ Codebook contains all information needed for compression/reconstruction """
        if any(x is None for x in [self.mean_flat, self.components]):
            raise RuntimeError("Compressor must be trained before requesting codebook.")

        return np.array([self.mean_flat.astype(self.dtype), self.components.astype(self.dtype)], dtype=object)

    def train(self, train_images):
        """
        Training phase of your algorithm - e.g. here you can perform PCA on training data
        
        Args:
            train_images  ... A list of NumPy arrays.
                              Each array is an image of shape H x W x C, i.e. 96 x 96 x 3
        """
        if len(train_images) == 0:
            raise ValueError("Training requires at least one image.")

        clean = [self._quantize_to_palette(img) for img in train_images]
        data = np.stack([im.astype(np.float32).reshape(-1) for im in clean], axis=0)
        self.mean_flat = data.mean(axis=0)
        data_centered = data - self.mean_flat
        u, s, vt = np.linalg.svd(data_centered, full_matrices=False)
        k = min(self.num_components, vt.shape[0])
        self.components = vt[:k].astype(np.float32)

    def compress(self, test_image):
        """ Given an array of shape H x W x C return compressed code """
        if any(x is None for x in [self.mean_flat, self.components]):
            raise RuntimeError("Call train() before compress().")

        q_img = self._quantize_to_palette(test_image).astype(np.int16)
        flat = q_img.reshape(-1).astype(np.float32)
        centered = flat - self.mean_flat
        coeffs = self.components.dot(centered)
        return coeffs.astype(self.dtype)


class ImageReconstructor:
    """ This class is used on the server to reconstruct images """
    def __init__(self, codebook):
        """ The only information this class may receive is the codebook """
        self.codebook = codebook
        self.mean_flat = codebook[0].astype(np.float32)
        self.components = codebook[1].astype(np.float32)
        self.spatial_shape = (96, 96, 3)

    def reconstruct(self, test_code):
        """ Given a compressed code of shape K, reconstruct the original image """
        rec_flat = self.mean_flat + self.components.T.dot(test_code.astype(np.float32))
        rec = rec_flat.reshape(self.spatial_shape)
        rec = np.clip(np.rint(rec), 0, 255).astype(np.uint8)
        return rec
