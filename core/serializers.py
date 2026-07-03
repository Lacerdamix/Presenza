from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password as dj_validate_password
from rest_framework import serializers
from .models import Event, Guest


class HostRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def validate_password(self, value):
        dj_validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("id", "name", "event_type", "date", "created_at")
        read_only_fields = ("id", "created_at")


class GuestSerializer(serializers.ModelSerializer):
    invite_url = serializers.SerializerMethodField()

    class Meta:
        model = Guest
        fields = (
            "id", "name", "phone", "status", "invite_token", "invite_url",
            "num_companions", "registered_at", "created_at",
        )
        read_only_fields = ("id", "status", "invite_token", "num_companions",
                            "registered_at", "created_at")

    def get_invite_url(self, obj):
        return f"{settings.INVITE_BASE_URL}/{obj.invite_token}"


class GuestRegistrationSerializer(serializers.Serializer):
    registered_name = serializers.CharField(max_length=200)
    num_companions = serializers.IntegerField(min_value=0, max_value=20, default=0)
    photo = serializers.ImageField()
