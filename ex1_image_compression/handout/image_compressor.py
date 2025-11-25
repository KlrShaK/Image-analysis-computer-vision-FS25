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
        
        # Here you can set some parameters of your algorithm, e.g.
        self.dtype = np.float16


    def get_codebook(self):
        """ Codebook contains all information needed for compression/reconstruction """
        
        # TODO ...
        codebook = np.array([])
        return codebook.astype(self.dtype)

    def train(self, train_images):
        """
        Training phase of your algorithm - e.g. here you can perform PCA on training data
        
        Args:
            train_images  ... A list of NumPy arrays.
                              Each array is an image of shape H x W x C, i.e. 96 x 96 x 3
        """
        N = len(train_images)
        
        # TODO ...

    def compress(self, test_image):
        """ Given an array of shape H x W x C return compressed code """

        # TODO
        test_code = np.array([])
        return test_code.astype(self.dtype)


class ImageReconstructor:
    """ This class is used on the server to reconstruct images """
    def __init__(self, codebook):
        """ The only information this class may receive is the codebook """
        self.codebook = codebook

    def reconstruct(self, test_code):
        """ Given a compressed code of shape K, reconstruct the original image """
        
        # TODO
        return -1