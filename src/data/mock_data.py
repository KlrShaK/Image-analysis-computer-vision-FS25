import numpy as np
import pandas as pd

def generate_mock_data(n=200):
    np.random.seed(42)
    data = pd.DataFrame({
        "Price": np.random.randint(5000, 50000, n),
        "Year": np.random.randint(2005, 2023, n),
        "Odometer": np.random.randint(10000, 150000, n),
        "Eco-Image": np.random.randint(1, 6, n),
        "Urban Practicality": np.random.randint(1, 6, n),
        "Family Friendliness": np.random.randint(1, 6, n),
        "Long-Trip Comfort": np.random.randint(1, 6, n),
        "Maintenance Risk": np.random.randint(1, 6, n),
        "LLM Confidence": np.round(np.random.uniform(0.4, 1.0, n), 2),
        "State": np.random.choice(
            ["CA", "TX", "FL", "NY", "WA", "IL", "CO", "NV", "AZ", "NC"], n
        ),
        "Manufacturer": np.random.choice(
            ["Ford", "Chevrolet", "Toyota", "Mercedes"], n
        ),
    })
    return data
