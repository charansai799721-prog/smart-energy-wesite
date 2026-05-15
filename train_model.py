import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
import joblib

df = pd.read_excel(r"E:\ai project\backend\dataset\smart_energy_training_dataset.xlsx")

features = [
    "AC_W",
    "Fridge_W",
    "WashingMachine_W",
    "TV_W",
    "Fan_W",
    "Light_W",
    "Other_Load_W",
    "Total_Power_W",
    "Current_A",
    "Energy_kWh_1hr"
]

target = "Highest_Consumer_Label"

X = df[features]
y = df[target]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

model = RandomForestClassifier(
    n_estimators=100,
    random_state=42
)

model.fit(X_train, y_train)

y_pred = model.predict(X_test)

print("Accuracy:", accuracy_score(y_test, y_pred))
print(classification_report(y_test, y_pred))

joblib.dump(model, "device_prediction_model.pkl")

print("Model saved successfully as device_prediction_model.pkl")