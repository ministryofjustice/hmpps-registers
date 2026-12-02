import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { hospitalRegister } from '../pages/components/agencyListPage'
import hospitalData from '../../server/routes/testutils/mockHospitalData'
import courtData from '../../server/routes/testutils/mockCourtData'

const rampton = hospitalData.hospital({
  hospitalId: 'RAMPTON',
  hospitalName: 'Rampton Secure Hospital',
  description: 'Rampton high security psychiatric hospital',
  active: false,
  inactiveDate: '2023-01-01',
  highSecurity: true,
  cjitCode: 'C00RA00',
  area: { code: '52', description: 'Nottinghamshire' },
  region: { code: 'EM', description: 'East Midlands' },
  geographicalArea: { code: 'NOTTS', description: 'Nottinghamshire and Derbyshire' },
  localAuthority: { code: '37UB', description: 'Bassetlaw District Council' },
  payrollRegion: { code: 'MID', description: 'Midlands' },
  addresses: [
    courtData.address({
      addressLine1: 'Woodbeck',
      addressLine2: 'Retford',
      town: 'Nottingham',
      county: 'Nottinghamshire',
      postcode: 'DN22 0PD',
      country: 'England',
    }),
  ],
  phoneNumbers: [
    { id: 1, number: '01777 248321' },
    { id: 2, number: '01777 248322' },
  ],
})

const sheffieldHospital = hospitalData.hospital({
  hospitalId: 'SHEFH',
  hospitalName: 'Sheffield Hospital',
  description: null,
  active: true,
  inactiveDate: null,
  highSecurity: false,
  cjitCode: null,
  area: null,
  region: null,
  geographicalArea: null,
  localAuthority: null,
  payrollRegion: null,
})

test.describe('Hospital register - hospital details navigation', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetHospitals([rampton, sheffieldHospital]),
      hmppsAgencyRegisterApi.stubGetHospital(rampton),
      hmppsAgencyRegisterApi.stubGetHospital(sheffieldHospital),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Will display hospital details', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, hospitalRegister, {
      id: rampton.hospitalId,
      name: rampton.hospitalName,
    })

    await expect(details.value('Code')).toHaveText('RAMPTON')
    await expect(details.value('Name')).toContainText(rampton.hospitalName)
    await expect(details.value('Description')).toContainText('Rampton high security psychiatric hospital')
    await expect(details.value('Active')).toContainText('Inactive')
    await expect(details.value('Date deactivated')).toContainText('1 January 2023')
    await expect(details.value('High security')).toContainText('Yes')
    await expect(details.value('CJIT Code')).toContainText('C00RA00')
    await expect(details.value('Area')).toContainText('Nottinghamshire')
    await expect(details.value('Region')).toContainText('East Midlands')
    await expect(details.value('Geographical area')).toContainText('Nottinghamshire and Derbyshire')
    await expect(details.value('Local Authority')).toContainText('Bassetlaw District Council')
    await expect(details.value('Payroll region')).toContainText('Midlands')
    const address = details.value('Address')
    await expect(address).toContainText('Woodbeck')
    await expect(address).toContainText('Retford')
    await expect(address).toContainText('Nottingham')
    await expect(address).toContainText('Nottinghamshire')
    await expect(address).toContainText('DN22 0PD')
    await expect(address).toContainText('England')
    await expect(details.value('Number')).toContainText(['01777 248321', '01777 248322'])
  })

  test('Will display an active, non high security hospital with optional details missing', async ({ page }) => {
    const details = await AgencyDetailsPage.openFromHomePage(page, hospitalRegister, {
      id: sheffieldHospital.hospitalId,
      name: sheffieldHospital.hospitalName,
    })

    await expect(details.value('Active')).toContainText('Active')
    await expect(details.rows('Date deactivated')).toHaveCount(0)
    await expect(details.value('High security')).toContainText('No')
    await expect(details.value('Description')).toContainText('Not provided')
    await expect(details.value('CJIT Code')).toContainText('Not provided')
    await expect(details.value('Area')).toContainText('Not provided')
    await expect(details.value('Payroll region')).toContainText('Not provided')
  })
})
