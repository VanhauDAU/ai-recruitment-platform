export const adminMfaKeys = {
  all: ['admin-mfa'],
  status: ['admin-mfa', 'status'],
  setup: (mfaToken) => ['admin-mfa', 'setup', mfaToken],
}
