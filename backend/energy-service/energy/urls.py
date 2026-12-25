from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AssociateMeterView,
    BatchImportView,
    DashboardView,
    DemoSimulationView,
    EcoChallengeProgressView,
    EcoCoachView,
    EnergyTipsView,
    ForecastView,
    GovernorateDetailView,
    GovernorateListView,
    GridStatusView,
    HealthView,
    InvoiceViewSet,
    MLModelViewSet,
    MeterViewSet,
    MyAnomalyScoreView,
    ReadingViewSet,
    SankeyFlowView,
    ScenarioResetView,
    ScenarioView,
    SolarQuoteView,
    SolarSimulateView,
    TunisianHolidayListView,
)

router = DefaultRouter()
router.register("meters", MeterViewSet, basename="meter")
router.register("readings", ReadingViewSet, basename="reading")
router.register("invoices", InvoiceViewSet, basename="invoice")
router.register("ml-models", MLModelViewSet, basename="ml-model")

urlpatterns = [
    path("meters/associate/", AssociateMeterView.as_view(), name="meter-associate"),
    path("readings/import/", BatchImportView.as_view(), name="readings-import"),
    path("dashboard/", DashboardView.as_view(), name="energy-dashboard"),
    path("my-anomaly-score/", MyAnomalyScoreView.as_view(), name="my-anomaly-score"),
    path("governorates/", GovernorateListView.as_view(), name="governorate-list"),
    path("governorates/<str:pk>/", GovernorateDetailView.as_view(), name="governorate-detail"),
    path("grid-status/", GridStatusView.as_view(), name="grid-status"),
    path("scenario/", ScenarioView.as_view(), name="grid-scenario"),
    path("scenario/reset/", ScenarioResetView.as_view(), name="grid-scenario-reset"),
    path("demo/<str:mode>/", DemoSimulationView.as_view(), name="demo-simulation"),
    path("forecast/", ForecastView.as_view(), name="load-forecast"),
    path("solar/simulate/", SolarSimulateView.as_view(), name="solar-simulate"),
    path("solar/quote/", SolarQuoteView.as_view(), name="solar-quote"),
    path("eco-coach/", EcoCoachView.as_view(), name="eco-coach"),
    path("eco-coach/challenges/<str:pk>/progress/", EcoChallengeProgressView.as_view(), name="eco-challenge-progress"),
    path("tips/", EnergyTipsView.as_view(), name="energy-tips"),
    path("holidays/", TunisianHolidayListView.as_view(), name="tunisian-holidays"),
    path("sankey/", SankeyFlowView.as_view(), name="sankey-flow"),
    path("health/", HealthView.as_view(), name="energy-health"),
    path("", include(router.urls)),
]
