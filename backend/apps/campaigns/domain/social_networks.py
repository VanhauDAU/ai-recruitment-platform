"""Social networks a campaign channel can post to automatically, and their limits.

One entry per network with a provider. Adding a network means one entry here,
one provider in ``services/social`` and the matching ``CampaignChannel.Kind``.
"""

from dataclasses import dataclass

from django.utils.translation import gettext_lazy


@dataclass(frozen=True)
class Capabilities:
    max_chars: int
    max_images: int
    requires_image: bool = False
    supports_delete: bool = True
    image_ratio: tuple[float, float] | None = None


@dataclass(frozen=True)
class SocialNetwork:
    key: str
    platform: str
    label: object
    channel_kind: str
    capabilities: Capabilities
    token_days: int | None = None
    token_refreshable: bool = True


FACEBOOK_PAGE = 'facebook_page'
INSTAGRAM = 'instagram'
THREADS = 'threads'
LINKEDIN = 'linkedin'

NETWORKS = {
    FACEBOOK_PAGE: SocialNetwork(
        key=FACEBOOK_PAGE,
        platform='Facebook',
        label=gettext_lazy('Fanpage Facebook'),
        channel_kind='facebook_page',
        capabilities=Capabilities(max_chars=5000, max_images=4),
    ),
    INSTAGRAM: SocialNetwork(
        key=INSTAGRAM,
        platform='Instagram',
        label=gettext_lazy('Instagram doanh nghiệp'),
        channel_kind='instagram',
        capabilities=Capabilities(
            max_chars=2200, max_images=10, requires_image=True, image_ratio=(0.8, 1.91)
        ),
    ),
    THREADS: SocialNetwork(
        key=THREADS,
        platform='Threads',
        label=gettext_lazy('Threads'),
        channel_kind='threads',
        capabilities=Capabilities(max_chars=500, max_images=10, image_ratio=(0.1, 10.0)),
        token_days=60,
    ),
    LINKEDIN: SocialNetwork(
        key=LINKEDIN,
        platform='LinkedIn',
        label=gettext_lazy('Trang cá nhân LinkedIn'),
        channel_kind='linkedin',
        capabilities=Capabilities(max_chars=3000, max_images=10, image_ratio=(0.1, 10.0)),
        token_days=60,
        token_refreshable=False,
    ),
}

NETWORK_CHOICES = [(network.key, network.label) for network in NETWORKS.values()]


def network_for_channel_kind(kind):
    """The network a channel of ``kind`` posts to automatically, or None."""
    return next((network for network in NETWORKS.values() if network.channel_kind == kind), None)
