from django.contrib import admin
from .models import (
    EquipmentRisk,
    FraudAlert,
    Intervention,
    Notification,
    Outage,
    ScheduledTask,
    SchedulerLog,
    WeatherSnapshot,
)

admin.site.register(Outage)
admin.site.register(Intervention)
admin.site.register(FraudAlert)
admin.site.register(ScheduledTask)
admin.site.register(SchedulerLog)
admin.site.register(WeatherSnapshot)
admin.site.register(Notification)
admin.site.register(EquipmentRisk)
