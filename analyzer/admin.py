from django.contrib import admin
from .models import CodeAnalysis

@admin.register(CodeAnalysis)
class CodeAnalysisAdmin(admin.ModelAdmin):
    list_display = ('user', 'language', 'action', 'created_at')
    list_filter = ('language', 'action', 'created_at')
    search_fields = ('user__username', 'code', 'action', 'language')
