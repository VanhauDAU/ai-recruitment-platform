from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from ..models import (
    CandidateConsent,
    CandidateEmailNotificationSettings,
    CandidateJobPreference,
)


class CandidateEmailNotificationSettingsApiTests(TestCase):
    url = '/api/candidate/email-notification-settings/'
    field_names = {
        'application_received_email',
        'application_received_web',
        'similar_jobs_in_application_email',
        'cv_activity_email',
        'cv_activity_web',
        'employer_invitation_email',
        'employer_invitation_web',
        'connect_message_email',
        'configured_job_alerts',
        'suitable_job_recommendations',
        'followed_company_jobs',
        'email_delivery_enabled',
    }

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            email='candidate-notifications@example.com',
            password='password',
            role='candidate',
            email_verified=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_get_returns_safe_defaults_without_creating_settings(self):
        self.assertFalse(CandidateEmailNotificationSettings.objects.exists())

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.data), self.field_names)
        self.assertFalse(response.data['suitable_job_recommendations'])
        self.assertTrue(
            all(
                value
                for key, value in response.data.items()
                if key != 'suitable_job_recommendations'
            )
        )
        self.assertFalse(CandidateEmailNotificationSettings.objects.exists())

    def test_get_returns_persisted_choices(self):
        CandidateEmailNotificationSettings.objects.create(
            candidate_profile=self.user.candidate_profile,
            configured_job_alerts=False,
            cv_activity_web=False,
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['configured_job_alerts'])
        self.assertFalse(response.data['cv_activity_web'])
        self.assertTrue(response.data['application_received_email'])
        self.assertEqual(CandidateEmailNotificationSettings.objects.count(), 1)

    def test_patch_creates_settings_and_preserves_unspecified_enabled_defaults(self):
        response = self.client.patch(
            self.url,
            {
                'suitable_job_recommendations': False,
                'application_received_web': False,
                'important_system_updates': False,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['suitable_job_recommendations'])
        self.assertFalse(response.data['application_received_web'])
        self.assertTrue(response.data['application_received_email'])
        # Removed switches are ignored rather than accepted silently into a column.
        self.assertNotIn('important_system_updates', response.data)
        settings = CandidateEmailNotificationSettings.objects.get()
        self.assertEqual(settings.candidate_profile, self.user.candidate_profile)

    def test_patch_is_partial_and_keeps_previous_choices(self):
        settings = CandidateEmailNotificationSettings.objects.create(
            candidate_profile=self.user.candidate_profile,
            configured_job_alerts=False,
            cv_activity_web=False,
        )

        response = self.client.patch(
            self.url,
            {'cv_activity_email': False},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        settings.refresh_from_db()
        self.assertFalse(settings.configured_job_alerts)
        self.assertFalse(settings.cv_activity_web)
        self.assertFalse(settings.cv_activity_email)
        self.assertFalse(settings.suitable_job_recommendations)

    def test_enabling_suitable_recommendations_requires_configured_preferences(self):
        response = self.client.patch(
            self.url,
            {'suitable_job_recommendations': True},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['code'], 'preferences_required')
        self.assertFalse(CandidateEmailNotificationSettings.objects.exists())

    def test_enabling_suitable_recommendations_requires_ai_consent(self):
        profile = self.user.candidate_profile
        profile.job_preferences_configured = True
        profile.save(update_fields=['job_preferences_configured', 'updated_at'])
        CandidateJobPreference.objects.create(candidate_profile=profile)

        response = self.client.patch(
            self.url,
            {'suitable_job_recommendations': True},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['code'], 'consent_required')

    def test_candidate_can_opt_in_after_granting_ai_consent(self):
        profile = self.user.candidate_profile
        profile.job_preferences_configured = True
        profile.save(update_fields=['job_preferences_configured', 'updated_at'])
        CandidateJobPreference.objects.create(candidate_profile=profile)
        CandidateConsent.objects.create(
            candidate_profile=profile,
            consent_type=CandidateConsent.ConsentType.AI_RECOMMENDATION,
            decision=CandidateConsent.Decision.GRANTED,
        )

        response = self.client.patch(
            self.url,
            {'suitable_job_recommendations': True},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['suitable_job_recommendations'])

    def test_settings_are_candidate_only(self):
        anonymous = APIClient()
        self.assertEqual(anonymous.get(self.url).status_code, 401)
        self.assertEqual(
            anonymous.patch(self.url, {'configured_job_alerts': True}, format='json').status_code,
            401,
        )

        employer = get_user_model().objects.create_user(
            email='notification-employer@example.com',
            password='password',
            role='employer',
        )
        anonymous.force_authenticate(employer)
        self.assertEqual(anonymous.get(self.url).status_code, 403)
        self.assertEqual(
            anonymous.patch(self.url, {'configured_job_alerts': True}, format='json').status_code,
            403,
        )
        self.assertFalse(CandidateEmailNotificationSettings.objects.exists())

    def test_patch_rejects_invalid_boolean_without_writing(self):
        response = self.client.patch(
            self.url,
            {'configured_job_alerts': 'not-a-boolean'},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('configured_job_alerts', response.data)
        self.assertFalse(CandidateEmailNotificationSettings.objects.exists())

    def test_unverified_candidate_cannot_reenable_job_email_but_can_disable(self):
        settings = CandidateEmailNotificationSettings.objects.create(
            candidate_profile=self.user.candidate_profile,
            configured_job_alerts=False,
        )
        self.user.email_verified = False
        self.user.save(update_fields=['email_verified', 'updated_at'])

        enabled = self.client.patch(
            self.url,
            {'configured_job_alerts': True},
            format='json',
        )
        self.assertEqual(enabled.status_code, 400)
        self.assertEqual(enabled.data['code'], 'email_unverified')
        settings.refresh_from_db()
        self.assertFalse(settings.configured_job_alerts)

        settings.configured_job_alerts = True
        settings.save(update_fields=['configured_job_alerts', 'updated_at'])
        disabled = self.client.patch(
            self.url,
            {'configured_job_alerts': False},
            format='json',
        )
        self.assertEqual(disabled.status_code, 200)
        self.assertFalse(disabled.data['configured_job_alerts'])

    def test_reenabling_followed_company_jobs_resets_its_delivery_window(self):
        CandidateEmailNotificationSettings.objects.create(
            candidate_profile=self.user.candidate_profile,
            followed_company_jobs=False,
        )

        with patch('apps.jobs.services.reset_candidate_job_delivery_cursors') as reset:
            response = self.client.patch(
                self.url,
                {'followed_company_jobs': True},
                format='json',
            )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['followed_company_jobs'])
        reset.assert_called_once()
        self.assertEqual(
            reset.call_args.kwargs,
            {'configured': False, 'suitable': False, 'followed': True},
        )

        self.user.email_verified = False
        self.user.save(update_fields=['email_verified', 'updated_at'])
        CandidateEmailNotificationSettings.objects.update(followed_company_jobs=False)
        blocked = self.client.patch(
            self.url,
            {'followed_company_jobs': True},
            format='json',
        )
        self.assertEqual(blocked.status_code, 400)
        self.assertEqual(blocked.data['code'], 'email_unverified')

    @patch(
        'apps.jobs.services.reset_candidate_job_delivery_cursors',
        side_effect=RuntimeError('cursor reset failed'),
    )
    def test_cursor_reset_failure_rolls_back_preference_transition(self, _reset):
        settings = CandidateEmailNotificationSettings.objects.create(
            candidate_profile=self.user.candidate_profile,
            configured_job_alerts=False,
        )
        self.client.raise_request_exception = False

        response = self.client.patch(
            self.url,
            {'configured_job_alerts': True},
            format='json',
        )

        self.assertEqual(response.status_code, 500)
        settings.refresh_from_db()
        self.assertFalse(settings.configured_job_alerts)
