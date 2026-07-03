from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Event


class HostRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("id", "name", "event_type", "date", "created_at")
        read_only_fields = ("id", "created_at")
