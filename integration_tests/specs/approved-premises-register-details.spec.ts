import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { approvedPremisesRegister } from '../pages/components/agencyListPage'
import approvedPremisesData from '../../server/routes/testutils/mockApprovedPremisesData'
import courtData from '../../server/routes/testutils/mockCourtData'

const sheffield = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'SHFAP',
  approvedPremisesName: 'Sheffield Approved Premises',
  description: 'Sheffield City Centre Approved Premises',
  contact: 'John Smith',
  active: false,
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  inactiveDate: '2023-12-31',
  cjitCode: 'C00SF00',
  area: { code: '52', description: 'South Yorkshire' },
  region: { code: 'YOHUM', description: 'Yorkshire and the Humber' },
  geographicalArea: { code: 'SYORKS', description: 'South Yorkshire and Humberside' },
  localAuthority: { code: '00CG', description: 'Sheffield City Council' },
  payrollRegion: { code: 'NE', description: 'North East' },
  addresses: [
    courtData.address({
      addressLine1: 'Shoreham Street',
      addressLine2: 'Highfield',
      town: 'Sheffield',
      county: 'South Yorkshire',
      postcode: 'S2 4SY',
      country: 'England',
    }),
  ],
  phoneNumbers: [
    { id: 1, number: '0114 220 2020' },
    { id: 2, number: '0114 220 2021' },
  ],
  emailAddresses: [
    { id: 1, address: 'office1@example.com' },
    { id: 2, address: 'office2@example.com' },
  ],
})

const leeds = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'LDSAP',
  approvedPremisesName: 'Leeds Approved Premises',
  description: null,
  contact: null,
  active: true,
  accessibleAccess: null,
  inactiveDate: null,
  cjitCode: null,
  area: null,
  region: null,
  geographicalArea: null,
  localAuthority: null,
  payrollRegion: null,
})

test.describe('Approved premises register - approved premises details navigation', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetAllApprovedPremises([sheffield, leeds]),
      hmppsAgencyRegisterApi.stubGetApprovedPremises(sheffield),
      hmppsAgencyRegisterApi.stubGetApprovedPremises(leeds),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Will display approved premises details', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, approvedPremisesRegister, {
      id: sheffield.approvedPremisesId,
      name: sheffield.approvedPremisesName,
    })

    await expect(details.value('Code')).toHaveText('SHFAP')
    await expect(details.value('Name')).toContainText(sheffield.approvedPremisesName)
    await expect(details.value('Description')).toContainText('Sheffield City Centre Approved Premises')
    await expect(details.value('Contact')).toContainText('John Smith')
    await expect(details.value('Active')).toContainText('Inactive')
    await expect(details.value('Date deactivated')).toContainText('31 December 2023')
    await expect(details.value('CJIT Code')).toContainText('C00SF00')
    await expect(details.value('Accessible access')).toContainText('Wheelchair access')
    await expect(details.value('Area')).toContainText('South Yorkshire')
    await expect(details.value('Region')).toContainText('Yorkshire and the Humber')
    await expect(details.value('Geographical area')).toContainText('South Yorkshire and Humberside')
    await expect(details.value('Local Authority')).toContainText('Sheffield City Council')
    await expect(details.value('Payroll region')).toContainText('North East')
    const address = details.value('Address')
    await expect(address).toContainText('Shoreham Street')
    await expect(address).toContainText('Highfield')
    await expect(address).toContainText('Sheffield')
    await expect(address).toContainText('South Yorkshire')
    await expect(address).toContainText('S2 4SY')
    await expect(address).toContainText('England')
    await expect(details.value('Number')).toContainText(['0114 220 2020', '0114 220 2021'])
    await expect(details.value('Email')).toContainText(['office1@example.com', 'office2@example.com'])
  })

  test('Will display an active approved premises with optional details missing', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, approvedPremisesRegister, {
      id: leeds.approvedPremisesId,
      name: leeds.approvedPremisesName,
    })

    await expect(details.value('Active')).toContainText('Active')
    await expect(details.rows('Date deactivated')).toHaveCount(0)
    await expect(details.value('Description')).toContainText('Not provided')
    await expect(details.value('Contact')).toContainText('Not provided')
    await expect(details.value('CJIT Code')).toContainText('Not provided')
    await expect(details.value('Accessible access')).toContainText('Not provided')
    await expect(details.value('Area')).toContainText('Not provided')
    await expect(details.value('Payroll region')).toContainText('Not provided')
  })
})
