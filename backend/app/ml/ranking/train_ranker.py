import pandas as pd
import joblib
import lightgbm as lgb

df = pd.read_csv("dataset/video1/label.csv")
# feature
X = df[["clip", "ocr", "importance"]]

# label
y = df["label"]

group = [len(X)]

model = lgb.LGBMRanker()

model.fit(X, y, group=group)

joblib.dump(model, "ranking/tnt_ranker.pkl")

print("모델 학습 완료")