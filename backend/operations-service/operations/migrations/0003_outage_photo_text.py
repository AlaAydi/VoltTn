from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("operations", "0002_equipmentrisk_notification"),
    ]

    operations = [
        migrations.AlterField(
            model_name="outage",
            name="photo_url",
            field=models.TextField(blank=True),
        ),
    ]
