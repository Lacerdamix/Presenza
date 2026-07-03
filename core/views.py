from rest_framework import generics, permissions
from .serializers import HostRegisterSerializer


class HostRegisterView(generics.CreateAPIView):
    serializer_class = HostRegisterSerializer
    permission_classes = [permissions.AllowAny]
