from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("Email obligatoire")
        user = self.model(email=self.normalize_email(email), **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("role", "ADMIN")
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, password, **extra)


class User(AbstractUser):
    class Role(models.TextChoices):
        CITOYEN = "CITOYEN", "Citoyen"
        OPERATEUR = "OPERATEUR", "Opérateur"
        TECHNICIEN = "TECHNICIEN", "Technicien"
        ADMIN = "ADMIN", "Administrateur"

    class Status(models.TextChoices):
        ACTIF = "ACTIF", "Actif"
        BLOQUE = "BLOQUE", "Bloqué"

    username = None
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CITOYEN)
    phone = models.CharField(max_length=30, blank=True)
    governorate = models.CharField(max_length=80, blank=True, default="Tunis")
    address = models.CharField(max_length=255, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    meter_number = models.CharField(max_length=50, blank=True)
    avatar = models.URLField(max_length=500, blank=True)
    consumption_threshold_kwh = models.PositiveIntegerField(default=400)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIF)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()

    @property
    def full_name(self) -> str:
        combined = f"{self.first_name} {self.last_name}".strip()
        return combined or self.email.split("@")[0]


class AuditLog(models.Model):
    class LogStatus(models.TextChoices):
        SUCCES = "SUCCES", "Succès"
        AVERTISSEMENT = "AVERTISSEMENT", "Avertissement"
        ECHEC = "ECHEC", "Échec"

    timestamp = models.DateTimeField(auto_now_add=True)
    user_email = models.EmailField()
    user_role = models.CharField(max_length=20)
    action = models.CharField(max_length=160)
    target = models.CharField(max_length=255)
    status = models.CharField(max_length=20, choices=LogStatus.choices, default=LogStatus.SUCCES)
    details = models.TextField(blank=True)

    class Meta:
        ordering = ["-timestamp"]
