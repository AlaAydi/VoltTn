from django.urls import path
from . import views

urlpatterns = [
    path("governorates/", views.governorates, name="governorates"),
    path("forecast/", views.forecast, name="forecast"),
    path("solar/simulate/", views.solar_simulate, name="solar_simulate"),
    path("status/", views.grid_status, name="grid_status"),
    path("grid-status/", views.grid_status, name="grid_status_alias"),
    path("update-scenario/", views.update_scenario, name="update_scenario"),
    path("reset-scenario/", views.reset_scenario, name="reset_scenario"),
    path("get-governorate/<str:id>/", views.get_governorate, name="get_governorate"),
    path("update-governorate/<str:id>/", views.update_governorate, name="update_governorate"),
]