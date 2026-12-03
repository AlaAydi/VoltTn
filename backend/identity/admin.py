from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

admin.site.register(User, UserAdmin)
admin.site.site_header = "VoltTn Administration"
admin.site.site_title = "VoltTn Admin"
admin.site.index_title = "Gestion du réseau électrique"