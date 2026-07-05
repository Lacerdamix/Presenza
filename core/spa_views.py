from django.conf import settings
from django.http import HttpResponse, Http404
from django.views import View


class SpaView(View):
    def get(self, request):
        index = settings.SPA_DIR / "index.html"
        if not index.exists():
            raise Http404("SPA build not found. Run `npm run build` in web/.")
        return HttpResponse(index.read_text(encoding="utf-8"))
