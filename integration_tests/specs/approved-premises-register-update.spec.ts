import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import { approvedPremisesRegister } from '../pages/components/agencyListPage'
import UpdateAgencyNameDescriptionPage from '../pages/components/edit/updateAgencyNameDescriptionPage'
import UpdateAgencyActivePage from '../pages/components/edit/updateAgencyActivePage'
import UpdateAgencyCjitCodePage from '../pages/components/edit/updateAgencyCjitCodePage'
import UpdateAgencyContactPage from '../pages/components/edit/updateAgencyContactPage'
import UpdateAgencyChoicePage from '../pages/components/edit/updateAgencyChoicePage'
import UpdateAgencyReferencePage from '../pages/components/edit/updateAgencyReferencePage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import AgencyPhonePage from '../pages/components/edit/agencyPhonePage'
import AgencyEmailPage from '../pages/components/edit/agencyEmailPage'
import approvedPremisesData from '../../server/routes/testutils/mockApprovedPremisesData'
import courtData from '../../server/routes/testutils/mockCourtData'

const premises = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'SHFPO',
  approvedPremisesName: 'Sheffield Approved Premises',
  description: 'Sheffield City Centre Approved Premises',
  contact: 'Duty Officer',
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
  emailAddresses: [{ id: 3, address: 'premises@example.com' }],
})
const name = premises.approvedPremisesName

const unchangedFields = {
  approvedPremisesName: name,
  description: premises.description,
  contact: 'Duty Officer',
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

const premisesCall = (endpoint: string, method: 'POST' | 'PUT') =>
  ({ approvedPremisesId: premises.approvedPremisesId, endpoint, method }) as const
const requestsTo = (endpoint: string, method: 'POST' | 'PUT') =>
  hmppsAgencyRegisterApi.getApprovedPremisesApiRequests(premisesCall(endpoint, method))
const updatedPremises = () => requestsTo('', 'PUT')

test.describe('Approved premises register - update approved premises', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetAllApprovedPremises([premises]),
      hmppsAgencyRegisterApi.stubGetApprovedPremises(premises),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubApprovedPremisesApi({ ...premisesCall('', 'PUT'), jsonBody: premises }),
    ])
    await signIn(page)
    await AgencyDetailsPage.openFromHomePage(page, approvedPremisesRegister, {
      id: premises.approvedPremisesId,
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
    const base = '/approved-premises-register'
    const updateLinks = [
      ['update-name-link', 'name-description'],
      ['update-description-link', 'name-description'],
      ['update-active-link', 'active'],
      ['update-inactive-date-link', 'active'],
      ['update-contact-link', 'contact'],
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
        expect(details.link(testId)).toHaveAttribute('href', `${base}/${path}/update?id=SHFPO`),
      ),
    )
    await expect(details.link('add-address-link')).toHaveAttribute('href', `${base}/address/create?id=SHFPO`)
    await expect(details.link('update-address-link')).toHaveAttribute(
      'href',
      `${base}/address/update?id=SHFPO&addressId=1`,
    )
    await expect(details.link('add-phone-number-link')).toHaveAttribute('href', `${base}/phone/create?id=SHFPO`)
    await expect(details.link('update-phone-number-link')).toHaveAttribute(
      'href',
      `${base}/phone/update?id=SHFPO&phoneId=7`,
    )
    await expect(details.link('add-email-address-link')).toHaveAttribute('href', `${base}/email/create?id=SHFPO`)
    await expect(details.link('update-email-address-link')).toHaveAttribute(
      'href',
      `${base}/email/update?id=SHFPO&emailId=3`,
    )
    await expect(details.link('delete-address-link')).toBeVisible()
    await expect(details.link('delete-phone-number-link')).toBeVisible()
    await expect(details.link('delete-email-address-link')).toBeVisible()
  })

  test('will update the name and description, keeping all other fields', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await expect(updatePage.name).toHaveValue(name)
    await updatePage.name.fill('Sheffield Approved Premises Centre')
    await updatePage.description.clear()
    await updatePage.saveButton.click()

    await expect((await AgencyDetailsPage.verifyOnPage(page, name)).updatedConfirmation).toContainText(
      'Approved premises has been updated',
    )
    expect(await updatedPremises()).toEqual([
      { ...unchangedFields, approvedPremisesName: 'Sheffield Approved Premises Centre', description: '' },
    ])
  })

  test('will require a name', async ({ page }) => {
    await follow(page, 'update-name-link')
    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    await updatePage.name.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toBeVisible()
    await UpdateAgencyNameDescriptionPage.verifyOnPage(page, name)
    expect(await updatedPremises()).toEqual([])
  })

  test('will reactivate the approved premises and drop the deactivation date', async ({ page }) => {
    await follow(page, 'update-active-link')
    const updatePage = await UpdateAgencyActivePage.verifyOnPage(page, name)
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.day).toHaveValue('1')
    await updatePage.active.check()
    await updatePage.saveButton.click()

    await expectUpdated(page)
    const { inactiveDate, ...withoutInactiveDate } = unchangedFields
    expect(await updatedPremises()).toEqual([{ ...withoutInactiveDate, active: true }])
  })

  test('will update and validate the CJIT code', async ({ page }) => {
    await follow(page, 'update-cjit-code-link')
    const updatePage = await UpdateAgencyCjitCodePage.verifyOnPage(page, name)
    await updatePage.cjitCode.fill('TOOLONG99')
    await updatePage.saveButton.click()
    await expect(updatePage.errorSummary).toContainText('CJIT code must be 7 characters or fewer')
    expect(await updatedPremises()).toEqual([])

    await updatePage.cjitCode.fill('C00NEW1')
    await updatePage.saveButton.click()
    await AgencyDetailsPage.verifyOnPage(page, name)
    expect(await updatedPremises()).toEqual([{ ...unchangedFields, cjitCode: 'C00NEW1' }])
  })

  test('will update and validate the contact', async ({ page }) => {
    await follow(page, 'update-contact-link')
    const updatePage = await UpdateAgencyContactPage.verifyOnPage(page, name)
    await expect(updatePage.contact).toHaveValue('Duty Officer')
    await updatePage.contact.fill('x'.repeat(81))
    await updatePage.saveButton.click()
    await expect(updatePage.errorSummary).toContainText('Contact must be 80 characters or fewer')
    expect(await updatedPremises()).toEqual([])

    await updatePage.contact.fill('Front desk')
    await updatePage.saveButton.click()
    await expectUpdated(page)
    expect(await updatedPremises()).toEqual([{ ...unchangedFields, contact: 'Front desk' }])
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
    expect(await updatedPremises()).toEqual([{ ...unchangedFields, accessibleAccess: 'WHEELCHAIR_ACCESS' }])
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
    expect(await updatedPremises()).toEqual([{ ...unchangedFields, areaCode: 'SY' }])
  })

  test('will show the API error and keep the entered values', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubApprovedPremisesApiError({
      ...premisesCall('', 'PUT'),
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
    expect(await updatedPremises()).toEqual([])
  })

  test('will add an address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('address', 'POST'),
      jsonBody: premises.addresses[0],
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
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('address/1', 'PUT'),
      jsonBody: premises.addresses[0],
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
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('phone-number', 'POST'),
      jsonBody: premises.phoneNumbers[0],
    })
    await follow(page, 'add-phone-number-link')
    const phonePage = await AgencyPhonePage.verifyOnPage(page, 'Add', name)
    await phonePage.phoneNumber.fill('0114 000 1111')
    await phonePage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('phone-number', 'POST')).toEqual([{ number: '0114 000 1111' }])
  })

  test('will update a phone number and reject invalid numbers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('phone-number/7', 'PUT'),
      jsonBody: premises.phoneNumbers[0],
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
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('email-address', 'POST'),
      jsonBody: premises.emailAddresses[0],
    })
    await follow(page, 'add-email-address-link')
    const emailPage = await AgencyEmailPage.verifyOnPage(page, 'Add', name)
    await emailPage.emailAddress.fill('new@example.com')
    await emailPage.saveButton.click()

    await expectUpdated(page)
    expect(await requestsTo('email-address', 'POST')).toEqual([{ address: 'new@example.com' }])
  })

  test('will update an email address and reject invalid addresses', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubApprovedPremisesApi({
      ...premisesCall('email-address/3', 'PUT'),
      jsonBody: premises.emailAddresses[0],
    })
    await follow(page, 'update-email-address-link')
    const emailPage = await AgencyEmailPage.verifyOnPage(page, 'Update', name)
    await expect(emailPage.emailAddress).toHaveValue('premises@example.com')
    await emailPage.emailAddress.fill('not-an-email')
    await emailPage.saveButton.click()
    await expect(emailPage.emailAddressError).toContainText('Enter a valid email address')

    await emailPage.emailAddress.fill('updated@example.com')
    await emailPage.saveButton.click()
    await expectUpdated(page)
    expect(await requestsTo('email-address/3', 'PUT')).toEqual([{ address: 'updated@example.com' }])
  })
})
