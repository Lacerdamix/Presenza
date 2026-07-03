from rest_framework import generics, permissions, viewsets
from .serializers import HostRegisterSerializer, EventSerializer
from .models import Event


class HostRegisterView(generics.CreateAPIView):
    serializer_class = HostRegisterSerializer
    permission_classes = [permissions.AllowAny]


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer

    def get_queryset(self):
        return Event.objects.filter(host=self.request.user)

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)
