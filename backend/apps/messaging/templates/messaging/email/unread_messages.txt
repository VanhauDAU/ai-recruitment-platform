{% load i18n %}{% if conversations|length == 1 %}{% with item=conversations.0 %}{% blocktranslate trimmed with sender=item.sender job=item.job_title count=item.count %}{{ sender }} đã gửi {{ count }} tin nhắn về vị trí {{ job }} mà bạn chưa đọc.{% endblocktranslate %}{% endwith %}{% else %}{% blocktranslate trimmed with count=total size=conversations|length %}Bạn có {{ count }} tin nhắn chưa đọc trong {{ size }} cuộc trò chuyện:{% endblocktranslate %}
{% for item in conversations %}
- {{ item.sender }}: {% blocktranslate trimmed with job=item.job_title count=item.count %}{{ count }} tin nhắn · {{ job }}{% endblocktranslate %}
  {{ item.url }}{% endfor %}{% endif %}

{% translate "Vì quyền riêng tư, nội dung tin nhắn chỉ hiển thị khi bạn đăng nhập ProCV." %}

{% if conversations|length == 1 %}{% blocktranslate trimmed with url=action_url %}Mở cuộc trò chuyện: {{ url }}{% endblocktranslate %}{% else %}{% blocktranslate trimmed with url=action_url %}Mở hộp thư ProCV Connect: {{ url }}{% endblocktranslate %}{% endif %}
{% include "emails/_signature.txt" %}
