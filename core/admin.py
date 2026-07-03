from django.contrib import admin
from .models import Event, Guest


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "event_type", "date", "host")
    list_filter = ("event_type",)


@admin.register(Guest)
class GuestAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "event", "status", "registered_at")
    list_filter = ("status",)
