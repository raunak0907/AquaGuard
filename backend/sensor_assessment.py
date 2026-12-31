
def assess_sensor_parameters(ph, tds, turbidity, temperature):
    if turbidity is None:
        turbidity_assessment = {
            "value": None,
            "unit": "NTU",
            "status": "Not calibrated",
            "acceptable_range": "0–1",
            "permissible_range": "1–5",
            "note": "NTU assessment unavailable. Turbidity is monitored separately using voltage classification."
        }
    else:
        turbidity_assessment = {
            "value": turbidity,
            "unit": "NTU",
            "status": (
                "Acceptable" if turbidity <= 1
                else "Permissible" if turbidity <= 5
                else "Exceeds checked limit"
            ),
            "acceptable_range": "0–1",
            "permissible_range": "1–5",
        }

    return {
        "pH": {
            "value": ph,
            "unit": "pH",
            "status": (
                "Acceptable" if 6.5 <= ph <= 8.5
                else "Exceeds checked limit"
            ),
            "acceptable_range": "6.5–8.5",
        },
        "TDS": {
            "value": tds,
            "unit": "mg/L",
            "status": (
                "Acceptable" if tds <= 500
                else "Permissible" if tds <= 2000
                else "Exceeds checked limit"
            ),
            "acceptable_range": "0–500",
            "permissible_range": "501–2000",
        },
        "Turbidity": turbidity_assessment,
        "Temperature": {
            "value": temperature,
            "unit": "°C",
            "status": "Monitoring only",
            "acceptable_range": None,
            "note": "No temperature threshold configured",
        },
    }
