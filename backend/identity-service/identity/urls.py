from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    AuditLogView,
    HealthView,
    LoginView,
    MeView,
    RegisterView,
    RoleView,
    UserDetailView,
    UserStatusView,
    UsersView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("token/", LoginView.as_view(), name="auth-token"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("users/", UsersView.as_view(), name="auth-users"),
    path("users/<int:pk>/", UserDetailView.as_view(), name="auth-user-detail"),
    path("users/<int:pk>/role/", RoleView.as_view(), name="auth-user-role"),
    path("users/<int:pk>/status/", UserStatusView.as_view(), name="auth-user-status"),
    path("audit-logs/", AuditLogView.as_view(), name="auth-audit-logs"),
    path("health/", HealthView.as_view(), name="auth-health"),
]
