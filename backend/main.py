
import network
import time
import json
import requests
from machine import Pin, I2C
import onewire
import ds18x20

WIFI_SSID = "Mohiuddin Khan"
WIFI_PASSWORD = "mkhan9234"

API_URL = "http://10.133.86.128:8000/readings"
SEND_INTERVAL = 10

I2C_ADDRESS = 0x48
I2C_SCL = 9
I2C_SDA = 8
TEMP_PIN = 7

PH4_VOLTAGE = 0.95692
PH686_VOLTAGE = 0.75744
PH9_VOLTAGE = 0.5254667

K_VALUE = 1.0
TDS_FACTOR = 0.5

i2c = I2C(
    0,
    scl=Pin(I2C_SCL),
    sda=Pin(I2C_SDA),
    freq=100000
)

wlan = network.WLAN(network.STA_IF)
wlan.active(True)

temp_sensor = ds18x20.DS18X20(
    onewire.OneWire(Pin(TEMP_PIN))
)

temp_devices = temp_sensor.scan()

if I2C_ADDRESS not in i2c.scan():
    raise RuntimeError("ADS1115 not detected at 0x48")

if not temp_devices:
    raise RuntimeError("DS18B20 not detected on GPIO7")



def connect_wifi():
    if wlan.isconnected():
        print("Wi-Fi already connected:", wlan.ifconfig())
        return True

    try:
        wlan.active(True)
        wlan.connect(WIFI_SSID, WIFI_PASSWORD)

        for _ in range(30):
            if wlan.isconnected():
                print("Wi-Fi connected successfully")
                print("ESP32 network configuration:", wlan.ifconfig())
                return True
            time.sleep(1)

    except Exception as error:
        print("Wi-Fi connection error:", error)

    print("Wi-Fi connection failed")
    return False



def read_ads_voltage(channel, ph_mode=False):
    if ph_mode:
        config = 0xC383 + (channel << 12)
    else:
        config = (
            0x8000
            | (0x4000 + (channel << 12))
            | 0x0200
            | 0x0100
            | 0x0080
            | 0x0003
        )

    i2c.writeto_mem(
        I2C_ADDRESS,
        0x01,
        bytes([config >> 8, config & 0xFF])
    )

    time.sleep_ms(20)

    data = i2c.readfrom_mem(I2C_ADDRESS, 0x00, 2)
    raw = (data[0] << 8) | data[1]

    if raw & 0x8000:
        raw -= 65536

    return raw * 4.096 / 32768


def read_ph():
    voltage = read_ads_voltage(0, True)

    if PH686_VOLTAGE <= voltage <= PH4_VOLTAGE:
        value = 17.719627 - (14.337277 * voltage)
    elif PH9_VOLTAGE <= voltage < PH686_VOLTAGE:
        value = 13.847535 - (9.225200 * voltage)
    else:
        raise ValueError("pH voltage outside calibration range")

    if not 0 <= value <= 14:
        raise ValueError("Invalid pH reading")

    return round(value, 2), voltage


def read_tds(temperature):
    voltage = read_ads_voltage(1)

    ec = (
        133.42 * voltage ** 3
        - 255.86 * voltage ** 2
        + 857.39 * voltage
    ) * K_VALUE

    ec_25 = ec / (1 + 0.02 * (temperature - 25))
    tds = ec_25 * TDS_FACTOR

    if tds < 0:
        raise ValueError("Invalid TDS reading")

    return round(tds, 2), voltage


def read_turbidity():
    voltage = read_ads_voltage(2)

    if voltage > 0.88:
        status = "CLEAR"
    elif voltage >= 0.60:
        status = "CLOUDY"
    else:
        status = "DIRTY"

    return round(voltage, 3), status


def read_temperature():
    temp_sensor.convert_temp()
    time.sleep_ms(750)

    values = [
        temp_sensor.read_temp(device)
        for device in temp_devices
    ]

    temperature = sum(values) / len(values)

    if not -55 <= temperature <= 125:
        raise ValueError("Invalid temperature reading")

    return round(temperature, 2)


def send_reading(payload):
    response = None

    try:
        response = requests.post(
            API_URL,
            data=json.dumps(payload),
            headers={"Content-Type": "application/json"}
        )

        print("HTTP Status:", response.status_code)
        print("Server Response:", response.text)

    except Exception as error:
        print("HTTP transmission error:", error)

    finally:
        if response is not None:
            response.close()


def main():
    print("AquaGuard ESP32-S3 starting")
    print("ADS1115:", i2c.scan())
    print("DS18B20 devices:", len(temp_devices))

    connect_wifi()

    while True:
        try:
            if not connect_wifi():
                time.sleep(5)
                continue

            temperature = read_temperature()
            ph, ph_voltage = read_ph()
            tds, tds_voltage = read_tds(temperature)
            turbidity_voltage, turbidity_status = read_turbidity()

            payload = {
                "pH": ph,
                "TDS": tds,
                "Temperature": temperature,
                "turbidity_voltage": turbidity_voltage,
                "turbidity_status": turbidity_status
            }

            print("Sensor readings:")
            print("pH:", ph, "Voltage:", round(ph_voltage, 3))
            print("TDS:", tds, "ppm")
            print("Temperature:", temperature, "C")
            print("Turbidity:", turbidity_voltage, "V")
            print("Water appearance:", turbidity_status)

            send_reading(payload)

        except Exception as error:
            print("Sensor cycle error:", error)

        time.sleep(SEND_INTERVAL)


try:
    main()
except KeyboardInterrupt:
    print("AquaGuard stopped")
