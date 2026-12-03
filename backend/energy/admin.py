from django.contrib import admin
from .models import Governorate

admin.site.register(Governorate)
admin.site.site_header = "VoltTn Energy"
admin.site.site_title = "VoltTn Energy"
admin.site.index_title = "Gestion du réseau électrique"