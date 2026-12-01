"""config URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. add_view(my_view)
    2. add_view_homepage(my_view.as_view())
Class-based views
    1. add_view.as_view()
Including another URLconf
    1. import include from django.urls
    2. add_urlpath('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    # API v1 endpoints
    path('api/v1/auth/', include('identity.urls')),
    path('api/v1/grid/', include('energy.urls')),
    path('api/v1/operations/', include('operations.urls')),
]