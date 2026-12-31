
from ml_engine import predict_wqi

result = predict_wqi(
    ph=7.05,
    tds=119.12
)

print("AquaGuard WQI Test")
print("------------------")
print("Predicted WQI:", result["predicted_wqi"])
print("Predicted Category:", result["predicted_classification"])
print("Reference WQI:", result["reference_wqi"])
print("Reference Category:", result["reference_classification"])
