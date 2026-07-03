import uuid

from django.conf import settings
from django.db import models


class Event(models.Model):
    class Type(models.TextChoices):
        WEDDING = "wedding", "Casamento"
        DEBUT_15 = "debut_15", "15 Anos"
        PARTY = "party", "Festa"
        OTHER = "other", "Outro"

    host = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="events"
    )
    name = models.CharField(max_length=200)
    event_type = models.CharField(max_length=20, choices=Type.choices)
    date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Guest(models.Model):
    class Status(models.TextChoices):
        INVITED = "invited", "Convidado"
        REGISTERED = "registered", "Cadastrado"
        APPROVED = "approved", "Aprovado"
        REJECTED = "rejected", "Rejeitado"

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="guests")
    name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30, blank=True)
    invite_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.INVITED
    )
    # Guest-filled at registration (Task 5):
    registered_name = models.CharField(max_length=200, blank=True)
    num_companions = models.PositiveSmallIntegerField(default=0)
    photo = models.ImageField(upload_to="guest_photos/", null=True, blank=True)
    face_encoding = models.JSONField(null=True, blank=True)
    registered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.status})"
