import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { otherAgencyRegister } from '../pages/components/agencyListPage'
import otherAgencyData from '../../server/routes/testutils/mockOtherAgencyData'
import courtData from '../../server/routes/testutils/mockCourtData'

const sheffieldPecsAgency = otherAgencyData.otherAgency({
  agencyId: 'SHFPECS',
  agencyName: 'Sheffield PECS Agency',
  description: 'Sheffield City Centre PECS Agency',
  active: false,
  inactiveDate: '2023-01-01',
  agencyType: 'PECS',
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  cjitCode: 'C00SH00',
  area: { code: '52', description: 'South Yorkshire' },
  region: { code: 'YOHUM', description: 'Yorkshire & Humberside' },
  geographicalArea: { code: 'YORK', description: 'Yorkshire and Humberside' },
  localAuthority: { code: '00CG', description: 'Sheffield City Council' },
  payrollRegion: { code: 'NEY', description: 'North East & Yorkshire' },
  addresses: [
    courtData.address({
      addressLine1: '1 Test Street',
      addressLine2: 'Testington',
      town: 'Testville',
      county: 'Testshire',
      postcode: 'TE1 1ST',
      country: 'Testland',
    }),
  ],
  emailAddresses: [
    { id: 1, address: 'test1@example.com' },
    { id: 2, address: 'test2@example.com' },
  ],
  phoneNumbers: [
    { id: 1, number: '0014 555 5555' },
    { id: 2, number: '0014 555 6666' },
  ],
})

test.describe('Other agency register - other agency details navigation', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetOtherAgencies([sheffieldPecsAgency]),
      hmppsAgencyRegisterApi.stubGetOtherAgency(sheffieldPecsAgency),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Will display other agency details', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, otherAgencyRegister, {
      id: sheffieldPecsAgency.agencyId,
      name: sheffieldPecsAgency.agencyName,
    })

    await expect(details.value('Code')).toHaveText('SHFPECS')
    await expect(details.value('Name')).toContainText(sheffieldPecsAgency.agencyName)
    await expect(details.value('Description')).toContainText('Sheffield City Centre PECS Agency')
    await expect(details.value('Active')).toContainText('Inactive')
    await expect(details.value('Other Agency Type')).toContainText('Prisoner Escort Custody Service')
    await expect(details.value('Date deactivated')).toContainText('1 January 2023')
    await expect(details.value('Accessible access')).toContainText('Wheelchair access')
    await expect(details.value('CJIT Code')).toContainText('C00SH00')
    await expect(details.value('Area')).toContainText('South Yorkshire')
    await expect(details.value('Region')).toContainText('Yorkshire & Humberside')
    await expect(details.value('Geographical area')).toContainText('Yorkshire and Humberside')
    await expect(details.value('Local Authority')).toContainText('Sheffield City Council')
    await expect(details.value('Payroll region')).toContainText('North East & Yorkshire')
    const address = details.value('Address')
    await expect(address).toContainText('1 Test Street')
    await expect(address).toContainText('Testington')
    await expect(address).toContainText('Testville')
    await expect(address).toContainText('Testshire')
    await expect(address).toContainText('TE1 1ST')
    await expect(address).toContainText('Testland')
    await expect(details.value('Email')).toContainText(['test1@example.com', 'test2@example.com'])
    await expect(details.value('Number')).toContainText(['0014 555 5555', '0014 555 6666'])
  })
})
