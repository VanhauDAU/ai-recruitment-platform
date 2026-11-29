"""Recruiter deletes closed applications: their data goes, candidate history stays."""

from datetime import timedelta

from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.candidates.services import release_due_candidate_notifications
from apps.cvs.models import CvAccessLog, CvExport, CvVersion
from apps.cvs.services import permanently_delete_cv

from ..models import Application
from . import test_workspace_api as workspace

Status = Application.Status
Workspace = workspace.RecruiterWorkspaceApiTests


@override_settings(MEDIA_ROOT=workspace.MEDIA_ROOT)
class RecruiterDeletionApiTests(APITestCase):
    setUp = Workspace.setUp
    login = Workspace.login
    url = Workspace.url
    decide = Workspace.decide

    def delete(self, body=None, query=''):
        body = body or {'public_ids': [self.application.public_id]}
        url = reverse('recruiter-application-bulk-delete') + query
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(url, body, format='json')

    def announce(self, status):
        self.assertEqual(self.decide(status).status_code, 200)
        release_due_candidate_notifications(now=timezone.now() + timedelta(minutes=6))

    def test_delete_destroys_recruiter_data_and_keeps_candidate_history(self):
        self.announce(Status.REJECTED)
        self.client.get(self.url('recruiter-application-snapshot'))
        version_id = self.application.submitted_cv_version_id
        Application.objects.filter(pk=self.application.pk).update(
            cover_letter='Hello', employer_note='Private'
        )

        response = self.delete()

        self.assertEqual(response.data, {'deleted': 1, 'skipped': 0})
        self.application.refresh_from_db()
        self.assertIsNone(self.application.submitted_cv_version_id)
        self.assertEqual((self.application.cover_letter, self.application.employer_note), ('', ''))
        self.assertFalse(CvVersion.objects.filter(pk=version_id).exists())
        self.assertTrue(CvAccessLog.objects.filter(version__isnull=True).exists())
        listed = self.client.get(reverse('recruiter-application-list'))
        self.assertEqual(listed.data['count'], 0)
        self.assertEqual(
            self.client.get(self.url('recruiter-application-snapshot')).status_code, 404
        )

        self.login(self.candidate)
        row = self.client.get(reverse('candidate-application-list-create')).data['results'][0]
        self.assertTrue(row['recruiter_deleted'])
        self.assertEqual(row['status'], Status.REJECTED)
        self.assertEqual(row['submitted_cv_title'], 'Workspace CV')
        self.assertIsNone(row['submitted_cv_version_public_id'])
        # The library CV is still theirs to delete.
        permanently_delete_cv(cv=self.cv, actor=self.candidate)

    def test_open_or_unannounced_applications_are_skipped(self):
        self.assertEqual(self.delete().data, {'deleted': 0, 'skipped': 1})
        self.decide(Status.REJECTED)
        self.assertEqual(self.delete().data, {'deleted': 0, 'skipped': 1})
        self.assertFalse(CvExport.objects.exists())
        self.application.refresh_from_db()
        self.assertIsNone(self.application.recruiter_deleted_at)

    def test_all_closed_follows_filters_and_ownership(self):
        self.announce(Status.ACCEPTED)
        self.login(self.outsider)
        self.assertEqual(self.delete().data, {'deleted': 0, 'skipped': 1})

        self.login(self.employer)
        missed = self.delete({'all_closed': True}, '?status=rejected')
        self.assertEqual(missed.data, {'deleted': 0, 'skipped': 0})
        self.assertEqual(self.delete({'all_closed': True}).data, {'deleted': 1, 'skipped': 0})

    def test_body_must_choose_exactly_one_mode(self):
        url = reverse('recruiter-application-bulk-delete')
        for body in ({}, {'public_ids': ['app_x'], 'all_closed': True}):
            self.assertEqual(self.client.post(url, body, format='json').status_code, 400)
