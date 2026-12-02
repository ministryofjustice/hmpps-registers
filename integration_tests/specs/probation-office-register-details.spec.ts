import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { probationOfficeRegister } from '../pages/components/agencyListPage'
import probationOfficeData from '../../server/routes/testutils/mockProbationOfficeData'
import courtData from '../../server/routes/testutils/mockCourtData'

const sheffield = probationOfficeData.probationOffice({
  probationOfficeId: 'SHFPO',
  probationOfficeName: 'Sheffield Probation Office',
  description: 'Sheffield City Centre Probation Office',
  contact: 'John Smith',
  active: false,
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  inactiveDate: '2023-12-31',
  cjitCode: 'C00SF00',
  area: { code: '52', description: 'South Yorkshire' },
  subarea: { code: 'SHF', description: 'Sheffield and Rotherham' },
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

const leeds = probationOfficeData.probationOffice({
  probationOfficeId: 'LDSPO',
  probationOfficeName: 'Leeds Probation Office',
  description: null,
  contact: null,
  active: true,
  accessibleAccess: null,
  inactiveDate: null,
  cjitCode: null,
  area: null,
  subarea: null,
  region: null,
  geographicalArea: null,
  localAuthority: null,
  payrollRegion: null,
})

test.describe('Probation office register - probation office details navigation', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetProbationOffices([sheffield, leeds]),
      hmppsAgencyRegisterApi.stubGetProbationOffice(sheffield),
      hmppsAgencyRegisterApi.stubGetProbationOffice(leeds),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Will display probation office details', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, probationOfficeRegister, {
      id: sheffield.probationOfficeId,
      name: sheffield.probationOfficeName,
    })

    await expect(details.value('Code')).toHaveText('SHFPO')
    await expect(details.value('Name')).toContainText(sheffield.probationOfficeName)
    await expect(details.value('Description')).toContainText('Sheffield City Centre Probation Office')
    await expect(details.value('Contact')).toContainText('John Smith')
    await expect(details.value('Active')).toContainText('Inactive')
    await expect(details.value('Date deactivated')).toContainText('31 December 2023')
    await expect(details.value('CJIT Code')).toContainText('C00SF00')
    await expect(details.value('Accessible access')).toContainText('Wheelchair access')
    await expect(details.value('Area')).toContainText('South Yorkshire')
    await expect(details.value('Subarea')).toContainText('Sheffield and Rotherham')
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

  test('Will display an active probation office with optional details missing', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, probationOfficeRegister, {
      id: leeds.probationOfficeId,
      name: leeds.probationOfficeName,
    })

    await expect(details.value('Active')).toContainText('Active')
    await expect(details.rows('Date deactivated')).toHaveCount(0)
    await expect(details.value('Description')).toContainText('Not provided')
    await expect(details.value('Contact')).toContainText('Not provided')
    await expect(details.value('CJIT Code')).toContainText('Not provided')
    await expect(details.value('Accessible access')).toContainText('Not provided')
    await expect(details.value('Subarea')).toContainText('Not provided')
    await expect(details.value('Area')).toContainText('Not provided')
    await expect(details.value('Payroll region')).toContainText('Not provided')
  })
})
