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
