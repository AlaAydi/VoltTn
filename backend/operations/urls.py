from django.urls import path
from . import views

urlpatterns = [
    path('outages/', views.outages, name='outages'),
    path('outages/report/', views.report_outage, name='report_outage'),
    path('fraud/alerts/', views.fraud_alerts, name='fraud_alerts'),
    path('weather/', views.weather, name='weather'),
    path('scheduler/tasks/', views.tasks, name='tasks'),
]