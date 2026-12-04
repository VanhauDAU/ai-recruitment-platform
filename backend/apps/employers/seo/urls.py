from django.urls import path

from apps.employers.seo.views import CompanySeoShellView, CompanySitemapView

urlpatterns = [
    path('sitemaps/companies.xml', CompanySitemapView.as_view(), name='seo-sitemap-companies'),
    path('cong-ty/<slug:slug>', CompanySeoShellView.as_view(), name='seo-company-detail'),
]
