from django.urls import path
from . import views

urlpatterns = [
    path('governorates/', views.governorates, name='governorates'),
    path('forecast/', views.forecast, name='forecast'),
    path('solar/simulate/', views.solar_simulate, name='solar_simulate'),
    path('status/', views.grid_status, name='grid_status'),
]