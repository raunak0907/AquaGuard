
from machine import Pin, I2C
import time

i2c = I2C(0, scl=Pin(9), sda=Pin(8), freq=100000)

ADDRESS = 0x48
CHANNEL = 0

PH4_VOLTAGE = 0.95692
PH686_VOLTAGE = 0.75744
PH9_VOLTAGE = 0.5254667

def read_voltage():
    config = 0xC383 + (CHANNEL << 12)

    i2c.writeto_mem(ADDRESS, 0x01, config.to_bytes(2, "big"))
    time.sleep_ms(10)

    raw = int.from_bytes(
        i2c.readfrom_mem(ADDRESS, 0x00, 2),
        "big"
    )

    if raw > 32767:
        raw -= 65536

    return raw * 4.096 / 32768

def voltage_to_ph(voltage):
    if PH686_VOLTAGE <= voltage <= PH4_VOLTAGE:
        return 17.719627 - (14.337277 * voltage)

    elif PH9_VOLTAGE <= voltage < PH686_VOLTAGE:
        return 13.847535 - (9.225200 * voltage)

    return None

def classify_ph(ph):
    if ph is None:
        return "OUT OF CALIBRATION RANGE"
    elif 6.8 <= ph <= 7.2:
        return "NEUTRAL"
    elif ph < 6.8:
        return "ACIDIC"
    else:
        return "ALKALINE"

while True:
    readings = [read_voltage() for _ in range(10)]
    average_voltage = sum(readings) / len(readings)

    ph_value = voltage_to_ph(average_voltage)

    print("--------------------------------")
    print("ADS1115 Channel: A0")
    print("Average Voltage:", round(average_voltage, 4), "V")

    if ph_value is not None:
        print("pH Value:", round(ph_value, 2))
        print("Water Status:", classify_ph(ph_value))
    else:
        print("pH Value: Outside calibrated range (pH 4-9)")

    time.sleep(2)
