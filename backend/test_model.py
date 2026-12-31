
from ml_engine import predict_water_quality
import json

test_readings = [
    {
        "pH": 7.2,
        "TDS": 240,
        "Turbidity": 3.5,
        "Temperature": 26.8
    },
    {
        "pH": 5.5,
        "TDS": 1800,
        "Turbidity": 300,
        "Temperature": 35
    }
]

for index, readings in enumerate(test_readings, start=1):

    result = predict_water_quality(
        ph=readings["pH"],
        tds=readings["TDS"],
        turbidity=readings["Turbidity"],
        temperature=readings["Temperature"]
    )

    print(f"\nTEST SAMPLE {index}")
    print(json.dumps(result, indent=4))
