from django.db import models
from django.contrib.auth.models import User


class Transaction(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="transactions",
    )
    amount = models.FloatField()
    time = models.FloatField()
    prediction = models.PositiveSmallIntegerField()
    features = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_result_display()} transaction for {self.user.username}"

    def get_result_display(self):
        return "Fraud" if self.prediction == 1 else "Not fraud"
