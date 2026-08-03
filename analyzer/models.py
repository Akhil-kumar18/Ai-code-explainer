from django.db import models
from django.contrib.auth.models import User

class CodeAnalysis(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='analyses')
    language = models.CharField(max_length=50)
    code = models.TextField()
    action = models.CharField(max_length=50)
    result = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = "Code Analyses"

    def __str__(self):
        return f"{self.user.username} - {self.action} ({self.language}) at {self.created_at.strftime('%Y-%m-%d %H:%M')}"
