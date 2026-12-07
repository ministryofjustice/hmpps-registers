import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { otherAgencyRegister } from '../pages/components/agencyListPage'
import UpdateAgencyNameDescriptionPage from '../pages/components/edit/updateAgencyNameDescriptionPage'
import UpdateAgencyActivePage from '../pages/components/edit/updateAgencyActivePage'
import UpdateAgencyCjitCodePage from '../pages/components/edit/updateAgencyCjitCodePage'
import UpdateAgencyChoicePage from '../pages/components/edit/updateAgencyChoicePage'
import UpdateAgencyReferencePage from '../pages/components/edit/updateAgencyReferencePage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import AgencyPhonePage from '../pages/components/edit/agencyPhonePage'
import AgencyEmailPage from '../pages/components/edit/agencyEmailPage'
import otherAgencyData from '../../server/routes/testutils/mockOtherAgencyData'
import courtData from '../../server/routes/testutils/mockCourtData'

const agency = otherAgencyData.otherAgency({
  agencyId: 'SHFPECS',
  agencyName: 'Sheffield PECS Agency',
  description: 'Sheffield City Centre PECS Agency',
  agencyType: 'PECS',
  accessibleAccess: 'ACCESSIBLE',
  active: false,
  inactiveDate: '2023-01-01',
  cjitCode: 'C00SF00',
  area: areas[0],
  region: { code: 'YOHUM', description: 'Yorkshire and the Humber' },
  geographicalArea: { code: 'SYORKS', description: 'South Yorkshire and Humberside' },
  localAuthority: { code: '00CG', description: 'Sheffield City Council' },
  payrollRegion: { code: 'NE', description: 'North East' },
  addresses: [
    courtData.address({
      id: 1,
      addressLine1: 'Shoreham Street',
      town: 'Sheffield',
      postcode: 'S2 4SY',
      country: 'England',
    }),
  ],
  phoneNumbers: [{ id: 7, number: '0114 220 2020' }],
  emailAddresses: [{ id: 3, address: 'custody@example.com' }],
})
const name = agency.agencyName
const agencyTypeField = { name: 'agencyType', label: 'agency type' }

const unchangedFields = {
  agencyName: name,
  description: agency.description,
  otherAgencyType: 'PECS',
  accessibleAccess: 'ACCESSIBLE',
  active: false,
  inactiveDate: '2023-01-01',
  cjitCode: 'C00SF00',
  areaCode: areas[0].code,
  regionCode: 'YOHUM',
  geographicalAreaCode: 'SYORKS',
  localAuthorityCode: '00CG',
  payrollRegionCode: 'NE',
}

const agencyCall = (endpoint: string, method: 'POST' | 'PUT') =>
  ({ agencyId: agency.agencyId, endpoint, method }) as const
const requestsTo = (endpoint: string, method: 'POST' | 'PUT') =>
  hmppsAgencyRegisterApi.getOtherAgencyApiRequests(agencyCall(endpoint, method))
const updatedAgency = () => requestsTo('', 'PUT')

test.describe('Other agency register - update other agency', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetOtherAgencies([agency]),
      hmppsAgencyRegisterApi.stubGetOtherAgency(agency),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubOtherAgencyApi({ ...agencyCall('', 'PUT'), jsonBody: agency }),
    ])
    await signIn(page)
    await AgencyDetailsPage.openFromHomePage(page, otherAgencyRegister, {
      id: agency.agencyId,
      name,
    })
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

  test('will show update links for every editable field and add links for addresses, phone numbers and emails', async ({
    page,
  }) => {
    const details = await AgencyDetailsPage.verifyOnPage(page, name)
    const base = '/other-agency-register'
    const updateLinks = [
      ['update-name-link', 'name-description'],
      ['update-description-link', 'name-description'],
      ['update-active-link', 'active'],
      ['update-inactive-date-link', 'active'],
      ['update-agency-type-link', 'agency-type'],
      ['update-cjit-code-link', 'cjit-code'],
      ['update-accessible-access-link', 'accessible-access'],
      ['update-area-link', 'area'],
      ['update-region-link', 'region'],
      ['update-geographical-area-link', 'geographical-area'],
      ['update-local-authority-link', 'local-authority'],
      ['update-payroll-region-link', 'payroll-region'],
    ]
    await Promise.all(
      updateLinks.map(([testId, path]) =>
        expect(details.link(testId)).toHaveAttribute('href', `${base}/${path}/update?id=SHFPECS`),
      ),
    )
    await expect(details.link('add-address-link')).toHaveAttribute('href', `${base}/address/create?id=SHFPECS`)
    await expect(details.link('update-address-link')).toHaveAttribute(
      'href',
      `${base}/address/update?id=SHFPECS&addressId=1`,
    )
    await expect(details.link('add-phone-number-link')).toHaveAttribute('href', `${base}/phone/create?id=SHFPECS`)
    await expect(details.link('update-phone-number-link')).toHaveAttribute(
      'href',
      `${base}/phone/update?id=SHFPECS&phoneId=7`,
    )
    await expect(details.link('add-email-address-link')).toHaveAttribute('href', `${base}/email/create?id=SHFPECS`)
    await expect(details.link('update-email-address-link')).toHaveAttribute(
      'href',
      `${base}/email/update?id=SHFPECS&emailId=3`,
    )
    await expect(details.link('delete-address-link')).toBeVisible()
    await expect(details.link('delete-phone-number-link')).toBeVisible()
    await expect(details.link('delete-email-address-link')).toBeVisible()
  })

  test('will update the name and description, keeping all other fields', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await expect(updatePage.name).toHaveValue(name)
    await updatePage.name.fill('Sheffield PECS Centre')
    await updatePage.description.clear()
    await updatePage.saveButton.click()

    await expect((await AgencyDetailsPage.verifyOnPage(page, name)).updatedConfirmation).toContainText(
      'Other agency has been updated',
    )
    expect(await updatedAgency()).toEqual([
      { ...unchangedFields, agencyName: 'Sheffield PECS Centre', description: '' },
    ])
  })

  test('will require a name', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await updatePage.name.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toBeVisible()
    await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    expect(await updatedAgency()).toEqual([])
  })

  test('will reactivate the other agency and drop the deactivation date', async ({ page }) => {
    await follow(page, 'update-active-link')
    const updatePage = await UpdateAgencyActivePage.verifyOnPage(page, name)
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.day).toHaveValue('1')
    await updatePage.active.check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    const { inactiveDate, ...withoutInactiveDate } = unchangedFields
    expect(await updatedAgency()).toEqual([{ ...withoutInactiveDate, active: true }])
  })

  test('will update and validate the CJIT code', async ({ page }) => {
    await follow(page, 'update-cjit-code-link')
    const updatePage = await UpdateAgencyCjitCodePage.verifyOnPage(page, name)
    await updatePage.cjitCode.fill('TOOLONG99')
    await updatePage.saveButton.click()
    await expect(updatePage.errorSummary).toContainText('CJIT code must be 7 characters or fewer')
    expect(await updatedAgency()).toEqual([])

    await updatePage.cjitCode.fill('C00NEW1')
    await updatePage.saveButton.click()
    await AgencyDetailsPage.verifyOnPage(page, name)
    expect(await updatedAgency()).toEqual([{ ...unchangedFields, cjitCode: 'C00NEW1' }])
  })

  test('will update the agency type', async ({ page }) => {
    await follow(page, 'update-agency-type-link')
    const updatePage = await UpdateAgencyChoicePage.verifyOnPage(page, agencyTypeField, name)
    await expect(updatePage.option('PECS')).toBeChecked()
    await updatePage.option('AIRPORT').check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    expect(await updatedAgency()).toEqual([{ ...unchangedFields, otherAgencyType: 'AIRPORT' }])
  })

  test('will update the accessible access', async ({ page }) => {
    await follow(page, 'update-accessible-access-link')
    const updatePage = await UpdateAgencyChoicePage.verifyOnPage(
      page,
      { name: 'accessibleAccess', label: 'accessible access' },
      name,
    )
    await expect(updatePage.option('ACCESSIBLE')).toBeChecked()
    await updatePage.option('WHEELCHAIR_ACCESS').check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    expect(await updatedAgency()).toEqual([{ ...unchangedFields, accessibleAccess: 'WHEELCHAIR_ACCESS' }])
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
    expect(await updatedAgency()).toEqual([{ ...unchangedFields, areaCode: 'SY' }])
  })

  test('will show the API error and keep the entered values', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApiError({
      ...agencyCall('', 'PUT'),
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
    expect(await updatedAgency()).toEqual([])
  })

  test('will add an address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('address', 'POST'),
      jsonBody: agency.addresses[0],
    })
    await follow(page, 'add-address-link')
    const addressPage = await AgencyAddressPage.verifyOnPage(page, 'Add', name)
    await addressPage.enterAddress({
      addressLine1: '1 New Road',
      town: 'Sheffield',
      postcode: 'S1 2BJ',
      country: 'England',
    })
    await addressPage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('address', 'POST')).toEqual([
      { addressLine1: '1 New Road', town: 'Sheffield', postcode: 'S1 2BJ', country: 'England' },
    ])
  })

  test('will update an address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('address/1', 'PUT'),
      jsonBody: agency.addresses[0],
    })
    await follow(page, 'update-address-link')
    const addressPage = await AgencyAddressPage.verifyOnPage(page, 'Update', name)
    await expect(addressPage.addressLine1).toHaveValue('Shoreham Street')
    await addressPage.addressLine1.fill('2 Shoreham Street')
    await addressPage.saveButton.click()

    await expectUpdated(page)
    const updates = await requestsTo('address/1', 'PUT')
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({ addressLine1: '2 Shoreham Street', town: 'Sheffield', postcode: 'S2 4SY' })
  })

  test('will add a phone number', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('phone-number', 'POST'),
      jsonBody: agency.phoneNumbers[0],
    })
    await follow(page, 'add-phone-number-link')
    const phonePage = await AgencyPhonePage.verifyOnPage(page, 'Add', name)
    await phonePage.phoneNumber.fill('0114 000 1111')
    await phonePage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('phone-number', 'POST')).toEqual([{ number: '0114 000 1111' }])
  })

  test('will update a phone number and reject invalid numbers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('phone-number/7', 'PUT'),
      jsonBody: agency.phoneNumbers[0],
    })
    await follow(page, 'update-phone-number-link')
    const phonePage = await AgencyPhonePage.verifyOnPage(page, 'Update', name)
    await expect(phonePage.phoneNumber).toHaveValue('0114 220 2020')
    await phonePage.phoneNumber.fill('abc')
    await phonePage.saveButton.click()
    await expect(phonePage.phoneNumberError).toContainText('Enter a phone number using only numbers')

    await phonePage.phoneNumber.fill('0114 999 8888')
    await phonePage.saveButton.click()
    await expectUpdated(page)
    expect(await requestsTo('phone-number/7', 'PUT')).toEqual([{ number: '0114 999 8888' }])
  })

  test('will add an email address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('email-address', 'POST'),
      jsonBody: agency.emailAddresses[0],
    })
    await follow(page, 'add-email-address-link')
    const emailPage = await AgencyEmailPage.verifyOnPage(page, 'Add', name)
    await emailPage.emailAddress.fill('new@example.com')
    await emailPage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('email-address', 'POST')).toEqual([{ address: 'new@example.com' }])
  })

  test('will update an email address and reject invalid addresses', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubOtherAgencyApi({
      ...agencyCall('email-address/3', 'PUT'),
      jsonBody: agency.emailAddresses[0],
    })
    await follow(page, 'update-email-address-link')
    const emailPage = await AgencyEmailPage.verifyOnPage(page, 'Update', name)
    await expect(emailPage.emailAddress).toHaveValue('custody@example.com')
    await emailPage.emailAddress.fill('not-an-email')
    await emailPage.saveButton.click()
    await expect(emailPage.emailAddressError).toContainText('Enter a valid email address')

    await emailPage.emailAddress.fill('updated@example.com')
    await emailPage.saveButton.click()
    await expectUpdated(page)
    expect(await requestsTo('email-address/3', 'PUT')).toEqual([{ address: 'updated@example.com' }])
  })
})
