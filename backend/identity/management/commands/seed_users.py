from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()

TEST_USERS = [
    ("citoyen", "citoyen@volttn.tn", "citoyen123", "CITOYEN", False, False),
    ("operateur", "operateur@volttn.tn", "operateur123", "OPERATEUR", False, False),
    ("technicien", "technicien@volttn.tn", "technicien123", "TECHNICIEN", False, False),
    ("admin", "admin@volttn.tn", "admin123", "ADMIN", True, True),
]


class Command(BaseCommand):
    help = "Create or update VoltTn demo/test users for all 4 roles."

    def handle(self, *args, **options):
        for username, email, password, role, is_staff, is_superuser in TEST_USERS:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "email": email,
                    "role": role,
                    "is_staff": is_staff,
                    "is_superuser": is_superuser,
                },
            )
            if not created:
                user.email = email
                user.role = role
                user.is_staff = is_staff
                user.is_superuser = is_superuser
            user.set_password(password)
            user.save()
            action = "Created" if created else "Updated"
            self.stdout.write(self.style.SUCCESS(f"{action} {username} ({role}) - {email}"))
