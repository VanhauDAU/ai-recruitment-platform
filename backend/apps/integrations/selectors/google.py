from ..models import GoogleConnection


def google_connection_for(user):
    """Kết nối Google của ``user`` hoặc None."""
    return GoogleConnection.objects.filter(user=user).first()
