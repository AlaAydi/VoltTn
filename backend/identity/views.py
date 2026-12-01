from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404

@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    """Custom login endpoint"""
    email = request.data.get('email')
    password = request.data.get('password')
    
    try:
        user = User.objects.get(email=email)
        if user.check_password(password):
            refresh = RefreshToken.for_user(user)
            return Response({
                'success': True,
                'user': {
                    'id': user.id,
                    'email': user.email,
                    'role': getattr(user, 'role', 'CITOYEN'),
                },
                'tokens': {
                    'access': str(refresh.access_token),
                    'refresh': str(refresh),
                }
            })
        return Response({
            'success': False,
            'message': 'Mot de passe incorrect.'
        }, status=401)
    except User.DoesNotExist:
        return Response({
            'success': False,
            'message': 'Aucun compte trouvé avec cet email.'
        }, status=404)

@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    """Custom registration endpoint"""
    from django.contrib.auth.models import User
    from django.db import IntegrityError
    
    email = request.data.get('email')
    password = request.data.get('password')
    role = request.data.get('role', 'CITOYEN')
    username = email.split('@')[0]  # Derive username from email
    
    try:
        user = User.objects.create_user(username=username, email=email, password=password)
        # Set role attribute
        setattr(user, 'role', role)
        user.save()
        
        refresh = RefreshToken.for_user(user)
        return Response({
            'success': True,
            'user': {
                'id': user.id,
                'email': user.email,
                'role': role,
            },
            'tokens': {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }
        }, status=201)
    except IntegrityError:
        return Response({
            'success': False,
            'message': 'Un compte existe déjà avec cette adresse email.'
        }, status=400)

@api_view(['POST'])
@permission_classes([AllowAny])
def logout(request):
    """Logout endpoint"""
    return Response({'success': True})

@api_view(['GET'])
@permission_classes([AllowAny])
def user_me(request):
    """Current user info"""
    user = request.user
    return Response({
        'id': user.id,
        'email': user.email,
        'role': getattr(user, 'role', 'CITOYEN'),
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def user_list(request):
    """List all users"""
    users = User.objects.all()
    return Response([
        {
            'id': u.id,
            'email': u.email,
            'role': getattr(u, 'role', 'CITOYEN'),
        } for u in users
    ])

@api_view(['GET'])
@permission_classes([AllowAny])
def token_refresh(request):
    """Token refresh endpoint"""
    return TokenObtainPairView.as_view()(request)