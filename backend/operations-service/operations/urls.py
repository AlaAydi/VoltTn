from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    FraudAlertViewSet,
    HealthView,
    InterventionViewSet,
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
    path("tasks/", ScheduledTaskListView.as_view(), name="scheduler-tasks"),
    path("tasks/<str:pk>/run/", ScheduledTaskRunView.as_view(), name="scheduler-task-run"),
    path("weather/", WeatherListView.as_view(), name="weather-list"),
    path("weather/refresh/", WeatherRefreshView.as_view(), name="weather-refresh"),
    path("weather/<str:gov_name>/", WeatherDetailView.as_view(), name="weather-detail"),
    path("health/", HealthView.as_view(), name="operations-health"),
    path("", include(router.urls)),
]
