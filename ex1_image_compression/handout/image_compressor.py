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
        # Use a small number of PCA components to keep code size tiny while denoising.
        self.num_components = 16
        self.dtype = np.float16
        self.mean_flat = None
        self.components = None
        self.spatial_shape = (96, 96, 3)


    def get_codebook(self):
        """ Codebook contains all information needed for compression/reconstruction """
        if self.mean_flat is None or self.components is None:
            raise RuntimeError("Compressor must be trained before requesting codebook.")

        # Pack mean and components into a single array to keep interface simple.
        codebook = np.vstack([self.mean_flat, self.components]).astype(self.dtype)
        return codebook

    def train(self, train_images):
        """
        Training phase of your algorithm - e.g. here you can perform PCA on training data
        
        Args:
            train_images  ... A list of NumPy arrays.
                              Each array is an image of shape H x W x C, i.e. 96 x 96 x 3
        """
        N = len(train_images)
        if N == 0:
            raise ValueError("Training requires at least one image.")

        # Flatten images to vectors of length H*W*C.
        data = np.stack([im.astype(np.float32).reshape(-1) for im in train_images], axis=0)

        # Compute data mean and center.
        self.mean_flat = data.mean(axis=0)
        data_centered = data - self.mean_flat

        # Compute PCA via SVD on the centered data matrix.
        u, s, vt = np.linalg.svd(data_centered, full_matrices=False)
        k = min(self.num_components, vt.shape[0])
        self.components = vt[:k].astype(np.float32)

    def compress(self, test_image):
        """ Given an array of shape H x W x C return compressed code """
        if self.mean_flat is None or self.components is None:
            raise RuntimeError("Call train() before compress().")

        flat = test_image.astype(np.float32).reshape(-1)
        centered = flat - self.mean_flat
        coeffs = self.components.dot(centered)
        return coeffs.astype(self.dtype)


class ImageReconstructor:
    """ This class is used on the server to reconstruct images """
    def __init__(self, codebook):
        """ The only information this class may receive is the codebook """
        self.codebook = codebook
        # Unpack mean and components from stacked codebook.
        self.mean_flat = codebook[0].astype(np.float32)
        self.components = codebook[1:].astype(np.float32)
        self.spatial_shape = (96, 96, 3)

    def reconstruct(self, test_code):
        """ Given a compressed code of shape K, reconstruct the original image """
        # Reconstruct flattened image and reshape back to H x W x C.
        rec_flat = self.mean_flat + self.components.T.dot(test_code.astype(np.float32))
        rec = rec_flat.reshape(self.spatial_shape)
        rec = np.clip(np.rint(rec), 0, 255).astype(np.uint8)
        return rec
