"""
URL configuration for VoltTn backend project.
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("identity.urls")),
    path("api/v1/grid/", include("energy.urls")),
    path("api/v1/operations/", include("operations.urls")),
]