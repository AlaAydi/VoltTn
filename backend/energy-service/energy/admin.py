from django.contrib import admin
from .models import EnergyTip, Governorate, GridScenario, Invoice, MLModelVersion, Meter, Reading

admin.site.register(Meter)
admin.site.register(Reading)
admin.site.register(Invoice)
admin.site.register(Governorate)
admin.site.register(GridScenario)
admin.site.register(MLModelVersion)
admin.site.register(EnergyTip)
