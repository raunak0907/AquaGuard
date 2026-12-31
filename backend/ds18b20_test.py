
from machine import Pin
import onewire
import ds18x20
import time

DATA_PIN = 7

sensor = ds18x20.DS18X20(onewire.OneWire(Pin(DATA_PIN)))
devices = sensor.scan()

print("AQUAGUARD DS18B20 TEMPERATURE TEST")
print("--------------------------------")

if not devices:
    print("ERROR: No DS18B20 sensor detected.")
else:
    print("Sensor detected:", len(devices))

    while True:
        try:
            sensor.convert_temp()
            time.sleep_ms(750)

            for device in devices:
                temperature = sensor.read_temp(device)
                print("Temperature: {:.2f} °C".format(temperature))

        except Exception as error:
            print("Sensor error:", error)

        time.sleep(2)
