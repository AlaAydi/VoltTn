from rest_framework import serializers
from .models import User, AuditLog

DEFAULT_AVATARS = {
    "CITOYEN": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    "OPERATEUR": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80",
    "TECHNICIEN": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    "ADMIN": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80",
}


def split_full_name(name: str) -> tuple[str, str]:
    parts = (name or "").strip().split(" ", 1)
    first_name = parts[0] if parts else ""
    last_name = parts[1].strip() if len(parts) > 1 else ""
    return first_name, last_name


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    meterNumber = serializers.CharField(source="meter_number", required=False, allow_blank=True)
    createdAt = serializers.SerializerMethodField()
    consumptionThresholdKwh = serializers.IntegerField(
        source="consumption_threshold_kwh", required=False
    )
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "name",
            "email",
            "first_name",
            "last_name",
            "role",
            "avatar",
            "phone",
            "governorate",
            "address",
            "latitude",
            "longitude",
            "meter_number",
            "meterNumber",
            "consumption_threshold_kwh",
            "consumptionThresholdKwh",
            "status",
            "created_at",
            "createdAt",
        )
        read_only_fields = ("id", "role", "status", "created_at", "createdAt")

    def get_name(self, obj: User) -> str:
        return obj.full_name

    def get_createdAt(self, obj: User) -> str:
        return obj.created_at.strftime("%Y-%m-%d") if obj.created_at else ""

    def get_avatar(self, obj: User) -> str:
        return obj.avatar or DEFAULT_AVATARS.get(obj.role, DEFAULT_AVATARS["CITOYEN"])

    def update(self, instance: User, validated_data: dict) -> User:
        name = self.initial_data.get("name")
        if isinstance(name, str) and name.strip():
            first_name, last_name = split_full_name(name)
            instance.first_name = first_name
            instance.last_name = last_name
        return super().update(instance, validated_data)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=4)
    name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    meterNumber = serializers.CharField(
        source="meter_number", write_only=True, required=False, allow_blank=True
    )
    role = serializers.ChoiceField(choices=User.Role.choices, required=False, default=User.Role.CITOYEN)

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "password",
            "name",
            "first_name",
            "last_name",
            "role",
            "phone",
            "governorate",
            "address",
            "meter_number",
            "meterNumber",
        )

    def create(self, validated_data: dict) -> User:
        name = validated_data.pop("name", "")
        if name and not validated_data.get("first_name"):
            first_name, last_name = split_full_name(name)
            validated_data["first_name"] = first_name
            validated_data["last_name"] = last_name

        role = validated_data.get("role", User.Role.CITOYEN)
        if not validated_data.get("avatar"):
            validated_data["avatar"] = DEFAULT_AVATARS.get(role, DEFAULT_AVATARS["CITOYEN"])
        if role == User.Role.ADMIN:
            validated_data["is_staff"] = True
        return User.objects.create_user(**validated_data)


class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, default="volttn123", min_length=4)
    name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    meterNumber = serializers.CharField(
        source="meter_number", write_only=True, required=False, allow_blank=True
    )

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "password",
            "name",
            "first_name",
            "last_name",
            "role",
            "phone",
            "governorate",
            "address",
            "meter_number",
            "meterNumber",
        )

    def create(self, validated_data: dict) -> User:
        name = validated_data.pop("name", "")
        if name and not validated_data.get("first_name"):
            first_name, last_name = split_full_name(name)
            validated_data["first_name"] = first_name
            validated_data["last_name"] = last_name

        role = validated_data.get("role", User.Role.CITOYEN)
        if role == User.Role.ADMIN:
            validated_data["is_staff"] = True
            validated_data["is_superuser"] = True
        validated_data["avatar"] = DEFAULT_AVATARS.get(role, DEFAULT_AVATARS["CITOYEN"])
        return User.objects.create_user(**validated_data)


class AuditLogSerializer(serializers.ModelSerializer):
    userEmail = serializers.EmailField(source="user_email")
    userRole = serializers.CharField(source="user_role")
    timestamp = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ("id", "timestamp", "userEmail", "userRole", "action", "target", "status", "details")
        read_only_fields = ("id", "timestamp")

    def get_timestamp(self, obj: AuditLog) -> str:
        return obj.timestamp.strftime("%d %b %Y %H:%M") if obj.timestamp else ""
