from django.urls import path
from . import views

urlpatterns = [
    path("outages/", views.outages, name="outages"),
    path("outage/report/", views.report_outage, name="report_outage"),
    path("outage/<str:outage_id>/status/", views.update_outage_status, name="update_outage_status"),
    path("outage/<str:outage_id>/technician/", views.assign_technician, name="assign_technician"),
    path("fraud/alerts/", views.fraud_alerts, name="fraud_alerts"),
    path("fraud/alert/<str:alert_id>/status/", views.update_fraud_status, name="update_fraud_status"),
    path("weather/refresh/", views.refresh_weather, name="refresh_weather"),
    path("weather/<str:gov_name>/", views.weather, name="weather"),
    path("tasks/", views.tasks, name="tasks"),
]