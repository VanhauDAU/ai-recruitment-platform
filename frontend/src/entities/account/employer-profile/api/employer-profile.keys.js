const employerProfileRoot = ['employer']
const employerCompanyRoot = [...employerProfileRoot, 'company']
const employerCompanyUpdateRequestsRoot = [...employerCompanyRoot, 'update-requests']
const employerCompanyDomainClaimsRoot = [...employerCompanyRoot, 'domain-claims']

export const employerProfileKeys = {
  all: employerProfileRoot,
  profile: [...employerProfileRoot, 'profile'],
  industries: [...employerProfileRoot, 'industries'],
  companyDirectory: [...employerProfileRoot, 'companies'],
  companyDirectoryPage: (query, page) => [...employerProfileRoot, 'companies', query, page],
  phoneChallenges: [...employerProfileRoot, 'phone-challenges'],
  phoneChallenge: (publicId) => [...employerProfileRoot, 'phone-challenges', publicId],
  company: employerCompanyRoot,
  companyCatalogs: [...employerCompanyRoot, 'catalogs'],
  companyDocuments: [...employerCompanyRoot, 'documents'],
  companyDocumentList: (scope) => [...employerCompanyRoot, 'documents', { scope }],
  companyUpdateRequests: employerCompanyUpdateRequestsRoot,
  companyUpdateRequestList: (scope) => [...employerCompanyUpdateRequestsRoot, { scope }],
  companyDomainClaims: employerCompanyDomainClaimsRoot,
  myCompanyJoinRequest: [...employerProfileRoot, 'company-join', 'mine'],
  companyJoinRequests: [...employerProfileRoot, 'company-join', 'requests'],
  myCompanyLeaveRequest: [...employerProfileRoot, 'company-leave', 'mine'],
  companyLeaveRequests: [...employerProfileRoot, 'company-leave', 'requests'],
  companyMembers: [...employerProfileRoot, 'company-members'],
  formerCompanyMembers: [...employerProfileRoot, 'company-members', 'former'],
}
