"""Pure definitions shared by the socket consumer and the publishers."""

TICKET_TTL_SECONDS = 30
REVALIDATE_SECONDS = 60
MAX_CLIENT_MESSAGE_BYTES = 256
CLOSE_UNAUTHORIZED = 4401
ADMIN_GROUP = 'role.admin'
ADMIN_QUEUE_CHANGED = 'admin.queue.changed'
EMPLOYER_INTERVIEW_CHANGED = 'employer.interview.changed'
EMPLOYER_REVIEW_CHANGED = 'employer.review.changed'


def user_group(user_id):
    """Per-account group: notification events are addressed to one account."""
    return f'user.{int(user_id)}'


def company_group(company_id):
    """Per-company group: employer-scoped refresh hints (interviews, reviews)."""
    return f'company.{int(company_id)}'
