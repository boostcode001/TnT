import os
import joblib
import numpy as np

model_path = os.path.join(os.path.dirname(__file__), "tnt_ranker.pkl")
model = joblib.load(model_path)

def rank_scenes(features):
    X = np.array(features)
    scores = model.predict(X)
    return scores
