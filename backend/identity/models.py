from django.db import models
from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    """Custom User model with role attribute."""
    ROLE_CHOICES = [
        ("CITOYEN", "Citoyen"),
        ("OPERATEUR", "Opérateur"),
        ("TECHNICIEN", "Technicien"),
        ("ADMIN", "Administrateur"),
    ]
    
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default="CITOYEN",
        verbose_name="Rôle",
    )
    
    def __str__(self):
        return f"{self.username} ({self.role})"