from django.db import models


class Governorate(models.Model):
    """Tunisian governorate model."""
    id = models.CharField(max_length=20, primary_key=True)
    name = models.CharField("Name", max_length=100)
    name_ar = models.CharField("Name Arabe", max_length=100, default="")
    code = models.CharField("Code", max_length=10, default="")
    capacity_mw = models.IntegerField("Capacity (MW)", default=0)
    current_load_mw = models.IntegerField("Current Load (MW)", default=0)
    peak_load_mw = models.IntegerField("Peak Load (MW)", default=0)
    status = models.CharField("Status", max_length=20, default="NORMAL")
    temperature_c = models.FloatField("Temperature (°C)", default=0.0)
    solar_radiation_kwh_m2 = models.FloatField("Solar Radiation (kWh/m²)", default=0.0)
    history_24h = models.JSONField("24h History", default=list)

    class Meta:
        verbose_name = "Governorate"
        verbose_name_plural = "Governorates"

    def __str__(self):
        return f"{self.name} ({self.code})"