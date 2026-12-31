
from machine import ADC, Pin
import time

adc = ADC(Pin(4))
adc.atten(ADC.ATTN_11DB)

while True:
    print("ADC:", adc.read())
    time.sleep(1)
