from flask import Flask, jsonify
from flask_cors import CORS
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest

app = Flask(__name__)
CORS(app)

@app.route("/data")
def get_data():
    time = pd.date_range(start="2025-01-01 06:00", periods=15, freq="h").strftime("%H:%M")
    power = np.array([150, 300, 600, 800, 1200, 1500, 1800, 2200, 2600, 3000, 3500, 4000, 4500, 5000, 6000])

    df = pd.DataFrame({"time": time, "power": power})

    model = IsolationForest(contamination=0.1, random_state=42)
    df["anomaly"] = model.fit_predict(df[["power"]])

    return jsonify(df.to_dict(orient="records"))

if __name__ == "__main__":
    app.run(debug=True)