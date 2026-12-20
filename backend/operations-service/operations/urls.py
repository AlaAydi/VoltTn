from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    EquipmentRiskListView,
    EquipmentRiskScheduleView,
    FraudAlertViewSet,
    HealthView,
    InterventionViewSet,
    NotificationListCreateView,
    NotificationReadAllView,
    NotificationReadView,
    OutageNlpExtractView,
    OutageViewSet,
    ScheduledTaskListView,
    ScheduledTaskRunView,
    WeatherDetailView,
    WeatherListView,
    WeatherRefreshView,
)

router = DefaultRouter()
router.register("outages", OutageViewSet, basename="outage")
router.register("interventions", InterventionViewSet, basename="intervention")
router.register("fraud-alerts", FraudAlertViewSet, basename="fraud-alert")

urlpatterns = [
    path("outages/extract-nlp/", OutageNlpExtractView.as_view(), name="outage-nlp-extract"),
    path("equipment-risks/", EquipmentRiskListView.as_view(), name="equipment-risk-list"),
    path("equipment-risks/<str:pk>/schedule/", EquipmentRiskScheduleView.as_view(), name="equipment-risk-schedule"),
    path("notifications/", NotificationListCreateView.as_view(), name="notification-list"),
    path("notifications/read-all/", NotificationReadAllView.as_view(), name="notification-read-all"),
    path("notifications/<int:pk>/read/", NotificationReadView.as_view(), name="notification-read"),
    path("tasks/", ScheduledTaskListView.as_view(), name="scheduler-tasks"),
    path("tasks/<str:pk>/run/", ScheduledTaskRunView.as_view(), name="scheduler-task-run"),
    path("weather/", WeatherListView.as_view(), name="weather-list"),
    path("weather/refresh/", WeatherRefreshView.as_view(), name="weather-refresh"),
    path("weather/<str:gov_name>/", WeatherDetailView.as_view(), name="weather-detail"),
    path("health/", HealthView.as_view(), name="operations-health"),
    path("", include(router.urls)),
]
