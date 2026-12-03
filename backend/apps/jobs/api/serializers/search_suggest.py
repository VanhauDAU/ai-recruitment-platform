from rest_framework import serializers

from common.storage.media import media_url_from_value


class SuggestedCompanySerializer(serializers.Serializer):
    name = serializers.CharField()
    slug = serializers.CharField()
    logo_url = serializers.SerializerMethodField()
    open_jobs = serializers.IntegerField()

    def get_logo_url(self, obj) -> str | None:
        return media_url_from_value(obj['logo_url'], request=self.context.get('request'))


class SuggestedCategorySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    open_jobs = serializers.IntegerField()


class PopularSearchTermSerializer(serializers.Serializer):
    term = serializers.CharField()
    open_jobs = serializers.IntegerField()


class JobSuggestSerializer(serializers.Serializer):
    """Payload of the candidate search dropdown (``job_search_suggestions``)."""

    suggestions = serializers.ListField(child=serializers.CharField())
    companies = SuggestedCompanySerializer(many=True)
    categories = SuggestedCategorySerializer(many=True)
    did_you_mean = serializers.CharField(allow_null=True)
    popular = PopularSearchTermSerializer(many=True)
