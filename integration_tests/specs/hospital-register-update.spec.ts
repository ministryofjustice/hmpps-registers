import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { hospitalRegister } from '../pages/components/agencyListPage'
import UpdateAgencyNameDescriptionPage from '../pages/components/edit/updateAgencyNameDescriptionPage'
import UpdateAgencyActivePage from '../pages/components/edit/updateAgencyActivePage'
import UpdateAgencyCjitCodePage from '../pages/components/edit/updateAgencyCjitCodePage'
import UpdateAgencyChoicePage from '../pages/components/edit/updateAgencyChoicePage'
import UpdateAgencyReferencePage from '../pages/components/edit/updateAgencyReferencePage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import AgencyPhonePage from '../pages/components/edit/agencyPhonePage'
import hospitalData from '../../server/routes/testutils/mockHospitalData'
import courtData from '../../server/routes/testutils/mockCourtData'

const hospital = hospitalData.hospital({
  hospitalId: 'RAMPTON',
  hospitalName: 'Rampton Secure Hospital',
  description: 'Rampton high security psychiatric hospital',
  active: false,
  inactiveDate: '2023-01-01',
  highSecurity: true,
  cjitCode: 'C00RA00',
  area: areas[0],
  region: { code: 'EM', description: 'East Midlands' },
  geographicalArea: { code: 'NOTTS', description: 'Nottinghamshire and Derbyshire' },
  localAuthority: { code: '37UB', description: 'Bassetlaw District Council' },
  payrollRegion: { code: 'MID', description: 'Midlands' },
  addresses: [
    courtData.address({
      id: 1,
      addressLine1: 'Woodbeck',
      town: 'Retford',
      postcode: 'DN22 0PD',
      country: 'England',
    }),
  ],
  phoneNumbers: [{ id: 7, number: '01777 248321' }],
})
const name = hospital.hospitalName

const unchangedFields = {
  hospitalName: name,
  description: hospital.description,
  active: false,
  inactiveDate: '2023-01-01',
  highSecurity: true,
  cjitCode: 'C00RA00',
  areaCode: areas[0].code,
  regionCode: 'EM',
  geographicalAreaCode: 'NOTTS',
  localAuthorityCode: '37UB',
  payrollRegionCode: 'MID',
}

const highSecurityField = { name: 'highSecurity', label: 'high security' }

const hospitalCall = (endpoint: string, method: 'POST' | 'PUT') =>
  ({ hospitalId: hospital.hospitalId, endpoint, method }) as const
const requestsTo = (endpoint: string, method: 'POST' | 'PUT') =>
  hmppsAgencyRegisterApi.getHospitalApiRequests(hospitalCall(endpoint, method))
const updatedHospitals = () => requestsTo('', 'PUT')

test.describe('Hospital register - update hospital', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetHospitals([hospital]),
      hmppsAgencyRegisterApi.stubGetHospital(hospital),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubHospitalApi({ ...hospitalCall('', 'PUT'), jsonBody: hospital }),
    ])
    await signIn(page)
    await AgencyDetailsPage.openFromHomePage(page, hospitalRegister, { id: hospital.hospitalId, name })
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Follows a link or button on the details page, by its test ID */
  const follow = async (page: Page, testId: string) => {
    await (await AgencyDetailsPage.verifyOnPage(page, name)).link(testId).first().click()
  }

  const expectUpdated = async (page: Page) =>
    expect((await AgencyDetailsPage.verifyOnPage(page, name)).updatedConfirmation).toBeVisible()

  test('will show update links for every editable field and add links for addresses and phone numbers', async ({
    page,
  }) => {
    const details = await AgencyDetailsPage.verifyOnPage(page, name)
    const base = '/hospital-register'
    const updateLinks = [
      ['update-name-link', 'name-description'],
      ['update-description-link', 'name-description'],
      ['update-active-link', 'active'],
      ['update-inactive-date-link', 'active'],
      ['update-high-security-link', 'high-security'],
      ['update-cjit-code-link', 'cjit-code'],
      ['update-area-link', 'area'],
      ['update-region-link', 'region'],
      ['update-geographical-area-link', 'geographical-area'],
      ['update-local-authority-link', 'local-authority'],
      ['update-payroll-region-link', 'payroll-region'],
    ]
    await Promise.all(
      updateLinks.map(([testId, path]) =>
        expect(details.link(testId)).toHaveAttribute('href', `${base}/${path}/update?id=RAMPTON`),
      ),
    )
    await expect(details.link('add-address-link')).toHaveAttribute('href', `${base}/address/create?id=RAMPTON`)
    await expect(details.link('update-address-link')).toHaveAttribute(
      'href',
      `${base}/address/update?id=RAMPTON&addressId=1`,
    )
    await expect(details.link('delete-address-link')).toHaveAttribute(
      'href',
      `${base}/address/delete?id=RAMPTON&addressId=1`,
    )
    await expect(details.link('add-phone-number-link')).toHaveAttribute('href', `${base}/phone/create?id=RAMPTON`)
    await expect(details.link('update-phone-number-link')).toHaveAttribute(
      'href',
      `${base}/phone/update?id=RAMPTON&phoneId=7`,
    )
    await expect(details.link('delete-phone-number-link')).toHaveAttribute(
      'href',
      `${base}/phone/delete?id=RAMPTON&phoneId=7`,
    )
    await expect(details.link('delete-hospital-button')).toHaveAttribute('href', `${base}/delete?id=RAMPTON`)
  })

  test('will update the name and description, keeping all other fields', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await expect(updatePage.name).toHaveValue(name)
    await updatePage.name.fill('Rampton Hospital')
    await updatePage.description.clear()
    await updatePage.saveButton.click()

    await expect((await AgencyDetailsPage.verifyOnPage(page, name)).updatedConfirmation).toContainText(
      'Hospital has been updated',
    )
    expect(await updatedHospitals()).toEqual([
      { ...unchangedFields, hospitalName: 'Rampton Hospital', description: '' },
    ])
  })

  test('will require a name', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await updatePage.name.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toBeVisible()
    await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    expect(await updatedHospitals()).toEqual([])
  })

  test('will reactivate the hospital and drop the deactivation date', async ({ page }) => {
    await follow(page, 'update-active-link')
    const updatePage = await UpdateAgencyActivePage.verifyOnPage(page, name)
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.day).toHaveValue('1')
    await updatePage.active.check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    const { inactiveDate, ...withoutInactiveDate } = unchangedFields
    expect(await updatedHospitals()).toEqual([{ ...withoutInactiveDate, active: true }])
  })

  test('will update whether the hospital is high security', async ({ page }) => {
    await follow(page, 'update-high-security-link')
    const updatePage = await UpdateAgencyChoicePage.verifyOnPage(page, highSecurityField, name)
    await expect(updatePage.heading).toContainText('Update high security for Rampton Secure Hospital')
    await expect(updatePage.option('true')).toBeChecked()
    await updatePage.option('false').check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    expect(await updatedHospitals()).toEqual([{ ...unchangedFields, highSecurity: false }])
  })

  test('will require a high security selection', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetHospital({ ...hospital, highSecurity: undefined })
    await follow(page, 'update-high-security-link')
    const updatePage = await UpdateAgencyChoicePage.verifyOnPage(page, highSecurityField, name)
    await expect(updatePage.checkedOptions).toHaveCount(0)
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('Select whether the hospital is high security')
    expect(await updatedHospitals()).toEqual([])
  })

  test('will update and validate the CJIT code', async ({ page }) => {
    await follow(page, 'update-cjit-code-link')
    const updatePage = await UpdateAgencyCjitCodePage.verifyOnPage(page, name)
    await updatePage.cjitCode.fill('TOOLONG99')
    await updatePage.saveButton.click()
    await expect(updatePage.errorSummary).toContainText('CJIT code must be 7 characters or fewer')
    expect(await updatedHospitals()).toEqual([])

    await updatePage.cjitCode.fill('C00NEW1')
    await updatePage.saveButton.click()
    await AgencyDetailsPage.verifyOnPage(page, name)
    expect(await updatedHospitals()).toEqual([{ ...unchangedFields, cjitCode: 'C00NEW1' }])
  })

  test('will update the area using the autocomplete', async ({ page }) => {
    await follow(page, 'update-area-link')
    const updatePage = await UpdateAgencyReferencePage.verifyOnPage(page, { id: 'area', label: 'area' }, name)
    await expect(updatePage.input).toHaveValue(areas[0].description)
    await updatePage.input.clear()
    await updatePage.input.pressSequentially('South')
    await updatePage.suggestion('South Yorkshire').click()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    expect(await updatedHospitals()).toEqual([{ ...unchangedFields, areaCode: 'SY' }])
  })

  test('will show the API error and keep the entered values', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubHospitalApiError({
      ...hospitalCall('', 'PUT'),
      userMessage: 'Name already in use',
    })
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await updatePage.name.fill('Duplicate')
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toContainText('Name already in use')
    await expect(updatePage.name).toHaveValue('Duplicate')
  })

  test('will cancel without saving', async ({ page }) => {
    await follow(page, 'update-name-link')
    await (await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)).cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, name)
    expect(await updatedHospitals()).toEqual([])
  })

  test('will add an address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubHospitalApi({
      ...hospitalCall('address', 'POST'),
      jsonBody: hospital.addresses[0],
    })
    await follow(page, 'add-address-link')
    const addressPage = await AgencyAddressPage.verifyOnPage(page, 'Add', name)
    await addressPage.enterAddress({
      addressLine1: '1 New Road',
      town: 'Retford',
      postcode: 'DN22 7AA',
      country: 'England',
    })
    await addressPage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('address', 'POST')).toEqual([
      { addressLine1: '1 New Road', town: 'Retford', postcode: 'DN22 7AA', country: 'England' },
    ])
  })

  test('will update an address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubHospitalApi({
      ...hospitalCall('address/1', 'PUT'),
      jsonBody: hospital.addresses[0],
    })
    await follow(page, 'update-address-link')
    const addressPage = await AgencyAddressPage.verifyOnPage(page, 'Update', name)
    await expect(addressPage.addressLine1).toHaveValue('Woodbeck')
    await addressPage.addressLine1.fill('2 Woodbeck Lane')
    await addressPage.saveButton.click()

    await expectUpdated(page)
    const updates = await requestsTo('address/1', 'PUT')
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({ addressLine1: '2 Woodbeck Lane', town: 'Retford', postcode: 'DN22 0PD' })
  })

  test('will add a phone number', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubHospitalApi({
      ...hospitalCall('phone-number', 'POST'),
      jsonBody: hospital.phoneNumbers[0],
    })
    await follow(page, 'add-phone-number-link')
    const phonePage = await AgencyPhonePage.verifyOnPage(page, 'Add', name)
    await phonePage.phoneNumber.fill('01777 000111')
    await phonePage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('phone-number', 'POST')).toEqual([{ number: '01777 000111' }])
  })

  test('will update a phone number and reject invalid numbers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubHospitalApi({
      ...hospitalCall('phone-number/7', 'PUT'),
      jsonBody: hospital.phoneNumbers[0],
    })
    await follow(page, 'update-phone-number-link')
    const phonePage = await AgencyPhonePage.verifyOnPage(page, 'Update', name)
    await expect(phonePage.phoneNumber).toHaveValue('01777 248321')
    await phonePage.phoneNumber.fill('abc')
    await phonePage.saveButton.click()
    await expect(phonePage.phoneNumberError).toContainText('Enter a phone number using only numbers')

    await phonePage.phoneNumber.fill('01777 999888')
    await phonePage.saveButton.click()
    await expectUpdated(page)
    expect(await requestsTo('phone-number/7', 'PUT')).toEqual([{ number: '01777 999888' }])
  })
})
