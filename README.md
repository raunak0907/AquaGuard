# 💧 AquaGuard
### IoT-Based Water Quality Monitoring & Machine Learning Anomaly Detection System

AquaGuard is an IoT and Machine Learning-based water quality monitoring system designed to monitor important water parameters, analyse collected sensor data, and identify unusual water-quality patterns using an Isolation Forest anomaly-detection model.

The project combines sensor-based data acquisition, machine learning, backend processing, database management, and a web-based dashboard to provide an integrated water-quality monitoring solution.

---

## 🚀 Project Overview

Traditional water-quality assessment often involves manual testing and laboratory procedures. AquaGuard aims to make monitoring more accessible through an integrated IoT-based approach.

The system monitors four important water-quality parameters:

- **pH:** Measures the acidity or alkalinity of water.
- **TDS:** Estimates the concentration of dissolved solids.
- **Turbidity:** Measures the relative cloudiness of water.
- **Temperature:** Measures the water temperature.

Collected sensor readings are processed and analysed to identify potentially abnormal water-quality conditions.

## ✨ Key Features

- Multi-parameter water-quality monitoring.
- IoT-based sensor data acquisition.
- TDS estimation with temperature compensation.
- Relative turbidity classification into clear, cloudy, and dirty samples.
- Machine Learning-based anomaly detection using Isolation Forest.
- Custom Water Quality Index (WQI) scoring approach.
- Backend APIs for sensor-data processing.
- PostgreSQL database integration.
- Web-based monitoring dashboard.
- Visual representation of water-quality readings and anomaly status.

## 🏗️ System Architecture

```text
             WATER SAMPLES
                   |
                   v
       +------------------------+
       |     SENSOR LAYER       |
       |                        |
       |  pH Sensor             |
       |  TDS Sensor            |
       |  Turbidity Sensor      |
       |  DS18B20 Temperature   |
       +------------------------+
                   |
                   v
       +------------------------+
       |   ESP32-S3 + ADS1115   |
       |   Data Acquisition     |
       +------------------------+
                   |
                   v
       +------------------------+
       |     FASTAPI BACKEND    |
       |  Data Processing       |
       |  Sensor Integration    |
       +------------------------+
                   |
                   v
       +------------------------+
       |   MACHINE LEARNING     |
       |   Isolation Forest     |
       |   Anomaly Detection    |
       +------------------------+
                   |
                   v
       +------------------------+
       |   POSTGRESQL DATABASE  |
       +------------------------+
                   |
                   v
       +------------------------+
       |    NEXT.JS DASHBOARD   |
       |  Data Visualization    |
       |  Monitoring & Alerts   |
       +------------------------+
```

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Programming Language | Python |
| Microcontroller | ESP32-S3 |
| ADC | ADS1115 |
| Sensors | pH, TDS, Turbidity, DS18B20 |
| Machine Learning | Scikit-learn |
| ML Algorithm | Isolation Forest |
| Backend | FastAPI |
| Frontend | Next.js, TypeScript |
| Database | PostgreSQL |
| Data Processing | NumPy, Pandas |
| Communication | Wi-Fi, I2C |

## 🔬 Hardware Components

| Component | Purpose |
|---|---|
| ESP32-S3 | Main microcontroller and wireless connectivity |
| ADS1115 | 16-bit analog-to-digital conversion |
| pH Sensor | Acidity and alkalinity measurement |
| TDS Sensor | Dissolved-solids estimation |
| Turbidity Sensor | Water cloudiness measurement |
| DS18B20 | Water temperature measurement |

## 🤖 Machine Learning

AquaGuard uses the **Isolation Forest algorithm**, an unsupervised machine learning technique for detecting anomalies in collected water-quality data.

### ML Workflow

1. Collect water-quality parameter readings.
2. Prepare and preprocess the dataset.
3. Apply the trained Isolation Forest model.
4. Identify unusual patterns in the input parameters.
5. Generate normal or anomaly predictions.

### Model Output

- **Normal:** Input readings follow patterns learned by the model.
- **Anomaly:** Input readings show unusual patterns compared with the learned data.

The model uses the same feature order, units, and preprocessing applied during training.

## 📊 Water Quality Index (WQI)

AquaGuard incorporates a custom prototype WQI scoring approach to combine the individual parameter scores into a single indicator.

The implemented scoring approach uses equal weighting:

```text
WQI = (pH Score + TDS Score +
       Turbidity Score + Temperature Score) / 4
```

The WQI is intended as a prototype assessment indicator and should not be interpreted as a certified laboratory water-quality index.

## 📈 Sensor Testing

Initial hardware testing has demonstrated distinguishable sensor responses.

### TDS Sensor

| Water Sample | Estimated TDS |
|---|---:|
| RO Water | 119.12 ppm |
| Diluted Saltwater | 318.68 ppm |
| Additional Saltwater | 911.79 ppm |

### Turbidity Sensor

| Water Sample | Average Voltage |
|---|---:|
| Clear / RO Water | 1.3114 V |
| Cloudy Water | 1.2445 V |
| Dirty Water | 0.8339 V |

**Note:** TDS values are provisional estimates. Turbidity values are relative voltage measurements and have not been converted into calibrated NTU values. Sensor repeatability and calibration are ongoing validation activities.

## 📁 Project Structure

```text
AquaGuard/
│
├── backend/
│   ├── app.py
│   ├── main.py
│   ├── aquaguard_main.py
│   ├── database.py
│   ├── ml_engine.py
│   ├── models.py
│   ├── schemas.py
│   ├── wqi_engine.py
│   ├── sensor_assessment.py
│   ├── serial_manager.py
│   ├── tds_test.py
│   ├── turbidity_test.py
│   ├── ph_test.py
│   ├── ds18b20_test.py
│   └── models/
│
├── frontend/
│   ├── app/
│   │   ├── device/
│   │   ├── page.tsx
│   │   ├── page1.tsx
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── public/
│   ├── package.json
│   └── next.config.ts
│
├── models/
│   ├── isolation_forest.pkl
│   ├── water_quality_rf.pkl
│   ├── water_scaler.pkl
│   └── aquaguard_wqi_model.pkl
│
├── main_esp32_backup.py
├── odisha_water_quality_1000_with_wqi.csv
├── requirements.txt
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/AquaGuard.git
cd AquaGuard
```

### 2. Backend Setup

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate it on macOS/Linux:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables in a local `.env` file according to the backend configuration.

### 3. Frontend Setup

Navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 4. Hardware Setup

1. Connect the ESP32-S3 to the required sensors.
2. Connect the ADS1115 using the I2C interface.
3. Verify sensor connections and power requirements.
4. Run the individual sensor test programs.
5. Verify readings before integrating the complete monitoring workflow.

## 🔐 Environment Variables

Create a local `.env` file for the required database credentials and application configuration.

Never commit `.env` files, API keys, passwords, or private credentials to GitHub.

## 🎯 Project Objectives

- Develop an integrated IoT-based water-quality monitoring prototype.
- Monitor multiple water-quality parameters.
- Apply machine learning for anomaly detection.
- Provide a centralized monitoring dashboard.
- Explore affordable technology for smarter water-quality assessment.

## 🔮 Future Enhancements

- Improve sensor calibration and measurement accuracy.
- Integrate all sensors into a unified acquisition pipeline.
- Enhance anomaly detection with additional validated water-quality datasets.
- Implement real-time dashboard updates.
- Add automated notifications for abnormal readings.
- Explore deployment for continuous field monitoring.

## ⚠️ Project Disclaimer

AquaGuard is an academic prototype developed for educational and demonstration purposes. Its current sensor readings, custom WQI scoring, and anomaly predictions are not a substitute for certified laboratory water-quality testing or regulatory compliance assessments.

## 👨‍💻 Project Status

**Development in Progress**

Sensor testing, calibration, hardware integration, backend development, and dashboard integration are being developed and validated incrementally.

---

**AquaGuard – Making Water Quality Monitoring Smarter with IoT and Machine Learning.**