from django.core.management.base import BaseCommand
from identity.models import AuditLog, User

SEED_USERS = [
    {
        "email": "citoyen@volttn.tn",
        "password": "citoyen123",
        "first_name": "Yassine",
        "last_name": "Ben Salem",
        "role": User.Role.CITOYEN,
        "phone": "+216 22 456 789",
        "governorate": "Tunis",
        "address": "14 Rue de la Liberté, Menzah 6, Tunis",
        "meter_number": "MTR-TN-882419",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "operateur@volttn.tn",
        "password": "operateur123",
        "first_name": "Ing. Leila",
        "last_name": "Mansour",
        "role": User.Role.OPERATEUR,
        "phone": "+216 71 890 123",
        "governorate": "Tunis",
        "address": "STEG Dispatching National, Belvédère, Tunis",
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "technicien@volttn.tn",
        "password": "technicien123",
        "first_name": "Karim",
        "last_name": "Trabelsi",
        "role": User.Role.TECHNICIEN,
        "phone": "+216 98 654 321",
        "governorate": "Ben Arous",
        "address": "District STEG Ben Arous, Équipe d'Intervention Rapide",
        "latitude": 36.7531,
        "longitude": 10.2189,
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "admin@volttn.tn",
        "password": "admin123",
        "first_name": "Dr. Amine",
        "last_name": "Bouazizi",
        "role": User.Role.ADMIN,
        "phone": "+216 71 345 678",
        "governorate": "Tunis",
        "address": "Direction des Systèmes d'Information, Tunis",
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
        "is_staff": True,
        "is_superuser": True,
    },
    {
        "email": "sarra.mahjoub@gmail.com",
        "password": "citoyen123",
        "first_name": "Sarra",
        "last_name": "Mahjoub",
        "role": User.Role.CITOYEN,
        "phone": "+216 55 123 456",
        "governorate": "Sousse",
        "address": "Sousse",
        "latitude": 35.8256,
        "longitude": 10.6369,
        "meter_number": "MTR-SO-441200",
        "avatar": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "tarak.ch@planet.tn",
        "password": "citoyen123",
        "first_name": "Tarak",
        "last_name": "Chaabane",
        "role": User.Role.CITOYEN,
        "phone": "+216 24 998 877",
        "governorate": "Sfax",
        "address": "Sfax",
        "latitude": 34.7406,
        "longitude": 10.7603,
        "meter_number": "MTR-SF-778811",
        "avatar": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "houssem.ghrab@steg.com.tn",
        "password": "operateur123",
        "first_name": "Houssem",
        "last_name": "Ghrab",
        "role": User.Role.OPERATEUR,
        "phone": "+216 71 889 001",
        "governorate": "Sousse",
        "address": "Sousse",
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "slim.tech@steg.com.tn",
        "password": "technicien123",
        "first_name": "Slim",
        "last_name": "Ben Amor",
        "role": User.Role.TECHNICIEN,
        "phone": "+216 93 456 789",
        "governorate": "Sousse",
        "address": "Sousse",
        "latitude": 35.8256,
        "longitude": 10.6369,
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "mounir.chaari@steg.com.tn",
        "password": "technicien123",
        "first_name": "Mounir",
        "last_name": "Chaari",
        "role": User.Role.TECHNICIEN,
        "phone": "+216 97 112 233",
        "governorate": "Sfax",
        "address": "Sfax",
        "latitude": 34.7406,
        "longitude": 10.7603,
        "meter_number": "",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "monia.khemir@topnet.tn",
        "password": "citoyen123",
        "first_name": "Monia",
        "last_name": "Khemir",
        "role": User.Role.CITOYEN,
        "phone": "+216 52 334 455",
        "governorate": "Bizerte",
        "address": "Bizerte",
        "meter_number": "MTR-BI-991122",
        "avatar": "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.ACTIF,
    },
    {
        "email": "nizar.romdhane@gmail.com",
        "password": "citoyen123",
        "first_name": "Nizar",
        "last_name": "Ben Romdhane",
        "role": User.Role.CITOYEN,
        "phone": "+216 29 443 322",
        "governorate": "Nabeul",
        "address": "Nabeul",
        "meter_number": "MTR-NA-556677",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80",
        "status": User.Status.BLOQUE,
    },
]

SEED_LOGS = [
    ("admin@volttn.tn", "ADMIN", "Mise à jour seuil d'alerte", "Gouvernorat Ben Arous (Seuil 520 MW)", "SUCCES", "Augmentation préventive de la tolérance pendant travaux poste Mégrine."),
    ("operateur@volttn.tn", "OPERATEUR", "Validation dossier de fraude", "Compteur MTR-SFX-3312", "SUCCES", "Dossier transmis au contentieux régional Sfax après analyse SHAP."),
    ("technicien@volttn.tn", "TECHNICIEN", "Clôture d'intervention", "Incident INC-2025-0814", "SUCCES", "Remplacement isolateur 10kV Sousse Ville validé et reconnecté."),
    ("admin@volttn.tn", "ADMIN", "Déploiement modèle ML", "VoltPredict-LightGBM v2.4.1", "SUCCES", "Activation en production suite à l'évaluation des métriques MAPE 2.12%."),
]


class Command(BaseCommand):
    help = "Seed initial VoltTN users and audit logs."

    def handle(self, *args, **options):
        created_count = 0
        for item in SEED_USERS:
            data = dict(item)
            email = data.pop("email")
            password = data.pop("password")
            user, created = User.objects.update_or_create(email=email, defaults=data)
            if created:
                user.set_password(password)
                user.save()
                created_count += 1

        if AuditLog.objects.count() == 0:
            for email, role, action, target, st, details in SEED_LOGS:
                AuditLog.objects.create(
                    user_email=email,
                    user_role=role,
                    action=action,
                    target=target,
                    status=st,
                    details=details,
                )

        self.stdout.write(self.style.SUCCESS(f"Identity seed OK ({created_count} users created)."))
