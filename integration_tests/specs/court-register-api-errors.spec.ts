import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  emailAddresses: [{ id: 1, address: 'original@example.com' }],
  phoneNumbers: [{ id: 1, number: '0114 555 1111' }],
  addresses: [courtData.address({ id: 1, town: 'Sheffield', country: 'England' })],
})

/** The rest of the address, entered alongside the field the API rejects */
const otherAddressFields = {
  addressLine2: 'Court Building',
  town: 'Sheffield',
  county: 'South Yorkshire',
  postcode: 'S1 2BJ',
  country: 'England',
}

type Flow = {
  name: string
  url: string
  endpoint: string
  method: 'POST' | 'PUT'
  field: string
  value: string
  corrected: string
  stubSuccess: () => Promise<unknown>
  /** set for the address forms, which have more fields to fill in and check */
  addressAction?: 'Add' | 'Update'
}

const flows: Flow[] = [
  {
    name: 'update email',
    url: '/court-register/email/update?id=SHFCC&emailId=1',
    endpoint: 'email-address/1',
    method: 'PUT',
    field: 'emailAddress',
    value: 'new@example.com',
    corrected: 'corrected@example.com',
    stubSuccess: () => hmppsAgencyRegisterApi.stubUpdateCourtEmailAddress({ courtId: 'SHFCC', emailId: 1 }),
  },
  {
    name: 'add phone',
    url: '/court-register/phone/create?id=SHFCC',
    endpoint: 'phone-number',
    method: 'POST',
    field: 'phoneNumber',
    value: '0114 555 2222',
    corrected: '3 0114 555 2222',
    stubSuccess: () => hmppsAgencyRegisterApi.stubAddCourtPhoneNumber('SHFCC'),
  },
  {
    name: 'update phone',
    url: '/court-register/phone/update?id=SHFCC&phoneId=1',
    endpoint: 'phone-number/1',
    method: 'PUT',
    field: 'phoneNumber',
    value: '0114 555 2222',
    corrected: '3 0114 555 2222',
    stubSuccess: () => hmppsAgencyRegisterApi.stubUpdateCourtPhoneNumber({ courtId: 'SHFCC', phoneId: 1 }),
  },
  {
    name: 'add address',
    url: '/court-register/address/create?id=SHFCC',
    endpoint: 'address',
    method: 'POST',
    field: 'addressline1',
    value: '2 New Street',
    corrected: '3 2 New Street',
    stubSuccess: () => hmppsAgencyRegisterApi.stubAddCourtAddress('SHFCC'),
    addressAction: 'Add',
  },
  {
    name: 'update address',
    url: '/court-register/address/update?id=SHFCC&addressId=1',
    endpoint: 'address/1',
    method: 'PUT',
    field: 'addressline1',
    value: '2 New Street',
    corrected: '3 2 New Street',
    stubSuccess: () => hmppsAgencyRegisterApi.stubUpdateCourtAddress({ courtId: 'SHFCC', addressId: 1 }),
    addressAction: 'Update',
  },
]

test.describe('Court register - API validation errors', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubGetTownSuggestions([
        { code: 'SHEF', description: 'Sheffield' },
        { code: 'SHEP', description: 'Shepton Mallet' },
        { code: 'LEED', description: 'Leeds' },
      ]),
      hmppsAgencyRegisterApi.stubGetCountySuggestions([
        { code: 'SY', description: 'South Yorkshire' },
        { code: 'WY', description: 'West Yorkshire' },
        { code: 'DERB', description: 'Derbyshire' },
      ]),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  flows.forEach(flow => {
    test(`will display the API message, retain input and allow retry for ${flow.name}`, async ({ page }) => {
      const userMessage = `Cannot ${flow.name}: this value already exists`
      await hmppsAgencyRegisterApi.stubCourtMutationError({
        courtId: court.courtId,
        endpoint: flow.endpoint,
        method: flow.method,
        userMessage,
      })
      await page.goto(flow.url)
      const input = page.locator(`input#${flow.field}`)
      const continueButton = page.getByTestId('continue-button')

      await input.fill(`  ${flow.value}  `)
      const addressPage = flow.addressAction
        ? await AgencyAddressPage.verifyOnPage(page, flow.addressAction, court.courtName)
        : undefined
      await addressPage?.enterAddress(otherAddressFields)
      await continueButton.click()

      await expect(page.locator(`#${flow.field}-error`)).toContainText(userMessage)
      expect(page.url()).toContain(flow.url)
      await expect(input).toHaveValue(flow.value)
      if (addressPage) {
        await expect(addressPage.addressLine2).toHaveValue('Court Building')
        await expect(addressPage.town).toHaveValue('Sheffield')
        await expect(addressPage.county).toHaveValue('South Yorkshire')
        await expect(addressPage.postcode).toHaveValue('S1 2BJ')
        await expect(addressPage.country('England')).toBeChecked()
      }

      await flow.stubSuccess()
      await input.fill(flow.corrected)
      await continueButton.click()

      const details = await CourtDetailsPage.verifyOnPage(page, court.courtName)
      await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
      await expect(details.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    })
  })
})
