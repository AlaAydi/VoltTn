from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model

User = get_user_model()


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    """Login endpoint - returns JWT tokens (supports username or email)."""
    identifier = request.data.get("username") or request.data.get("email")
    password = request.data.get("password")
    if not identifier or not password:
        return Response({"error": "Identifiant et mot de passe requis"}, status=400)

    user = authenticate(username=identifier, password=password)
    if not user and "@" in str(identifier):
        matched_user = User.objects.filter(email__iexact=identifier).first()
        if matched_user:
            user = authenticate(username=matched_user.username, password=password)

    if not user:
        return Response({"error": "Identifiants invalides"}, status=401)
    refresh = RefreshToken.for_user(user)
    return Response({
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role,
        },
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def register_view(request):
    """Register endpoint - creates new user with role."""
    username = request.data.get("username")
    email = request.data.get("email")
    password = request.data.get("password")
    role = request.data.get("role", "CITOYEN")
    
    if not username or not password:
        return Response({"error": "Username and password required"}, status=400)
    
    try:
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            role=role,
        )
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "role": user.role,
            },
        }, status=201)
    except Exception as e:
        return Response({"error": str(e)}, status=400)


@api_view(["GET"])
@permission_classes([AllowAny])
def me_view(request):
    """Current user info."""
    user = request.user if request.user.is_authenticated else None
    if user:
        return Response({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role,
        })
    return Response({"detail": "Non authentifié"}, status=401)


@api_view(["GET"])
@permission_classes([AllowAny])
def user_list(request):
    """List all users."""
    users = User.objects.all()
    return Response([
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "role": u.role,
        } for u in users
    ])