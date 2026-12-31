
from machine import Pin, I2C
import onewire
import ds18x20
import time

i2c = I2C(0, scl=Pin(9), sda=Pin(8), freq=100000)

ADDRESS = 0x48
CHANNEL = 1

TEMP_PIN = 7
K_VALUE = 1.0
TDS_FACTOR = 0.5

ow = onewire.OneWire(Pin(TEMP_PIN))
ds = ds18x20.DS18X20(ow)
roms = ds.scan()

if not roms:
    raise RuntimeError("DS18B20 not detected on GPIO7")


def read_temperature():
    ds.convert_temp()
    time.sleep_ms(750)
    temperatures = [ds.read_temp(rom) for rom in roms]
    return sum(temperatures) / len(temperatures)


def read_voltage():
    config = (
        0x8000
        | (0x4000 + (CHANNEL << 12))
        | 0x0200
        | 0x0100
        | 0x0080
        | 0x0003
    )

    i2c.writeto_mem(
        ADDRESS, 0x01,
        bytes([config >> 8, config & 0xFF])
    )

    time.sleep_ms(20)

    data = i2c.readfrom_mem(ADDRESS, 0x00, 2)
    raw = (data[0] << 8) | data[1]

    if raw & 0x8000:
        raw -= 65536

    return raw * 4.096 / 32768


def voltage_to_tds(voltage, temperature):
    ec = (
        133.42 * voltage ** 3
        - 255.86 * voltage ** 2
        + 857.39 * voltage
    ) * K_VALUE

    ec_25 = ec / (1 + 0.02 * (temperature - 25))
    tds = ec_25 * TDS_FACTOR

    return ec, ec_25, tds


print("AquaGuard - TDS with Live Temperature")

if ADDRESS not in i2c.scan():
    raise RuntimeError("ADS1115 not detected")

while True:
    temperature = read_temperature()

    readings = []

    for _ in range(10):
        readings.append(read_voltage())
        time.sleep_ms(300)

    average_voltage = sum(readings) / len(readings)

    ec, ec_25, tds = voltage_to_tds(
        average_voltage, temperature
    )

    print("Voltage:", round(average_voltage, 4), "V")
    print("Water Temperature:", round(temperature, 2), "C")
    print("EC at measured temperature:", round(ec, 2), "uS/cm")
    print("EC at 25 C:", round(ec_25, 2), "uS/cm")
    print("Estimated TDS:", round(tds, 2), "ppm")
    print("--------------------------------")

    time.sleep(2)
