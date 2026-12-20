from rest_framework import generics, permissions, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import AuditLog, User
from .serializers import (
    AdminCreateUserSerializer,
    AuditLogSerializer,
    RegisterSerializer,
    UserSerializer,
)


def _record_audit(actor_email: str, actor_role: str, action: str, target: str, status_val: str = "SUCCES", details: str = "") -> None:
    AuditLog.objects.create(
        user_email=actor_email,
        user_role=actor_role,
        action=action,
        target=target,
        status=status_val,
        details=details or "Opération journalisée par le service Identity VoltTN.",
    )


class VoltTokenSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["email"] = user.email
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        if self.user.status == User.Status.BLOQUE:
            raise AuthenticationFailed("Votre compte a été suspendu par un administrateur STEG.")
        data["user"] = UserSerializer(self.user).data
        return data


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = VoltTokenSerializer.get_token(user)
        _record_audit(user.email, user.role, "Inscription utilisateur", user.email, "SUCCES")
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(TokenObtainPairView):
    serializer_class = VoltTokenSerializer
    permission_classes = [permissions.AllowAny]


class MeView(APIView):
    def _get_user(self, request) -> User | None:
        return User.objects.filter(pk=request.user.id).first()

    def get(self, request):
        user = self._get_user(request)
        if not user:
            return Response({"detail": "Utilisateur introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response(UserSerializer(user).data)

    def patch(self, request):
        user = self._get_user(request)
        if not user:
            return Response({"detail": "Utilisateur introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = UserSerializer(user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class UsersView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        users = User.objects.all().order_by("-created_at")
        return Response(UserSerializer(users, many=True).data)

    def post(self, request):
        serializer = AdminCreateUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        actor = User.objects.filter(pk=request.user.id).first()
        _record_audit(
            actor.email if actor else "admin@volttn.tn",
            request.user.role,
            "Création utilisateur",
            user.email,
            "SUCCES",
        )
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class UserDetailView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def delete(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return Response({"detail": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        if str(user.id) == str(request.user.id):
            return Response({"detail": "Impossible de supprimer votre propre compte."}, status=status.HTTP_400_BAD_REQUEST)
        email = user.email
        user.delete()
        actor = User.objects.filter(pk=request.user.id).first()
        _record_audit(
            actor.email if actor else "admin@volttn.tn",
            request.user.role,
            "Suppression compte utilisateur",
            email,
            "AVERTISSEMENT",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class RoleView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return Response({"detail": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        role = request.data.get("role")
        if role not in User.Role.values:
            return Response({"detail": "Rôle invalide"}, status=status.HTTP_400_BAD_REQUEST)
        user.role = role
        user.is_staff = role == User.Role.ADMIN
        user.is_superuser = role == User.Role.ADMIN
        user.save(update_fields=["role", "is_staff", "is_superuser"])
        actor = User.objects.filter(pk=request.user.id).first()
        _record_audit(
            actor.email if actor else "admin@volttn.tn",
            request.user.role,
            "Changement de rôle",
            f"{user.email} -> {role}",
            "SUCCES",
        )
        return Response(UserSerializer(user).data)


class UserStatusView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return Response({"detail": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        next_status = request.data.get("status")
        if not next_status:
            next_status = User.Status.BLOQUE if user.status == User.Status.ACTIF else User.Status.ACTIF
        if next_status not in User.Status.values:
            return Response({"detail": "Statut invalide"}, status=status.HTTP_400_BAD_REQUEST)
        user.status = next_status
        user.save(update_fields=["status"])
        actor = User.objects.filter(pk=request.user.id).first()
        _record_audit(
            actor.email if actor else "admin@volttn.tn",
            request.user.role,
            "Modification statut utilisateur",
            f"{user.email} -> {next_status}",
            "SUCCES",
        )
        return Response(UserSerializer(user).data)


class AuditLogView(APIView):
    def get(self, request):
        if request.user.role not in {"ADMIN", "OPERATEUR"}:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)
        logs = AuditLog.objects.all()[:100]
        return Response(AuditLogSerializer(logs, many=True).data)

    def post(self, request):
        if request.user.role not in {"ADMIN", "OPERATEUR"}:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)
        actor = User.objects.filter(pk=request.user.id).first()
        log = AuditLog.objects.create(
            user_email=actor.email if actor else request.data.get("userEmail", "admin@volttn.tn"),
            user_role=request.user.role,
            action=request.data.get("action", "Action système"),
            target=request.data.get("target", "Plateforme VoltTN"),
            status=request.data.get("status", "SUCCES"),
            details=request.data.get("details", ""),
        )
        return Response(AuditLogSerializer(log).data, status=status.HTTP_201_CREATED)


class TechniciansView(APIView):
    def get(self, request):
        if request.user.role not in {"ADMIN", "OPERATEUR", "TECHNICIEN"}:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)
        techs = User.objects.filter(role=User.Role.TECHNICIEN, status=User.Status.ACTIF).order_by("first_name")
        return Response(UserSerializer(techs, many=True).data)


class IdentityStatsView(APIView):
    def get(self, request):
        if request.user.role not in {"ADMIN", "OPERATEUR"}:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)
        return Response(
            {
                "totalUsers": User.objects.count(),
                "activeUsers": User.objects.filter(status=User.Status.ACTIF).count(),
                "blockedUsers": User.objects.filter(status=User.Status.BLOQUE).count(),
            }
        )


class HealthView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "identity"})
