import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const firstAddress = courtData.address({
  id: 1,
  addressLine1: '1 First Street',
  addressLine2: 'First Building',
  town: 'Leeds',
  county: 'West Yorkshire',
  postcode: 'LS1 1UR',
  country: 'England',
})
const secondAddress = courtData.address({
  id: 2,
  addressLine1: '2 Second Street',
  addressLine2: 'Second Building',
  town: 'Sheffield',
  county: 'South Yorkshire',
  postcode: 'S1 2BJ',
  country: 'England',
})
const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  addresses: [firstAddress, secondAddress],
})

const updatedAddresses = (addressId = 2) =>
  hmppsAgencyRegisterApi.getUpdatedCourtAddresses({ courtId: court.courtId, addressId })

const countries = ['England', 'Northern Ireland', 'Scotland', 'Wales']

test.describe('Court register - update an address', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubUpdateCourtAddress({ courtId: court.courtId, addressId: 2 }),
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
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddress = async (page: Page, index: number) => {
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateAddressLinks.nth(index).click()
    return AgencyAddressPage.verifyOnPage(page, 'Update', court.courtName)
  }
  const openSecondAddress = (page: Page) => openAddress(page, 1)

  const expectPrefilled = async (addressPage: AgencyAddressPage, address: typeof secondAddress) => {
    await expect(addressPage.addressId).toHaveValue(String(address.id))
    await expect(addressPage.addressLine1).toHaveValue(address.addressLine1)
    await expect(addressPage.addressLine2).toHaveValue(address.addressLine2)
    await expect(addressPage.town).toHaveValue(address.town)
    await expect(addressPage.county).toHaveValue(address.county)
    await expect(addressPage.postcode).toHaveValue(address.postcode)
    await expect(addressPage.country(address.country)).toBeChecked()
  }

  /** Clears the selected country, which a user cannot do once one is chosen */
  const clearCountry = (addressPage: AgencyAddressPage, name: string) =>
    addressPage.country(name).evaluate(input => {
      const radio = input as HTMLInputElement
      radio.checked = false
    })

  test('will show an update link for each address', async () => {
    await expect(details.updateAddressLinks).toHaveCount(2)
    await expect(details.updateAddressLinks.nth(0)).toContainText('Update')
    await expect(details.updateAddressLinks.nth(0)).toHaveAttribute(
      'href',
      '/court-register/address/update?id=SHFCC&addressId=1',
    )
    await expect(details.updateAddressLinks.nth(1)).toContainText('Update')
    await expect(details.updateAddressLinks.nth(1)).toHaveAttribute(
      'href',
      '/court-register/address/update?id=SHFCC&addressId=2',
    )
  })

  test('will prefill only the selected address including its autocomplete fields and country', async ({ page }) => {
    const firstPage = await openAddress(page, 0)
    await expectPrefilled(firstPage, firstAddress)
    await firstPage.cancelLink.click()

    const addressPage = await openSecondAddress(page)
    await expectPrefilled(addressPage, secondAddress)
    await expect(addressPage.caption).toContainText('Update address')
    await expect(addressPage.saveButton).toContainText('Confirm and save')
    await expect(addressPage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will cancel without sending an update request', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.addressLine1.fill('Unsaved address')
    await addressPage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await updatedAddresses()).toEqual([])
    expect(await updatedAddresses(1)).toEqual([])
  })

  test('will require town, postcode and country and retain cleared fields rather than API values', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.enterAddress({ addressLine1: '', addressLine2: '', town: '', county: '', postcode: '' })
    await clearCountry(addressPage, 'England')
    await addressPage.saveButton.click()

    await expect(addressPage.error('addresstown')).toContainText('Enter the town or city')
    await expect(addressPage.error('addresspostcode')).toContainText('Enter the postcode, like AA11AA')
    await expect(addressPage.error('addresscountry')).toContainText('Select the country')
    await expect(addressPage.addressLine1).toHaveValue('')
    await expect(addressPage.addressLine2).toHaveValue('')
    await expect(addressPage.town).toHaveValue('')
    await expect(addressPage.county).toHaveValue('')
    await expect(addressPage.postcode).toHaveValue('')
    await Promise.all(countries.map(country => expect(addressPage.country(country)).not.toBeChecked()))
    await expect(addressPage.addressId).toHaveValue('2')
    await expect(page).toHaveURL(/\/court-register\/address\/update\?id=SHFCC&addressId=2/)
    expect(await updatedAddresses()).toEqual([])
  })

  test('will reject an invalid postcode and redisplay every submitted field and country', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.enterAddress({
      addressLine1: '3 Changed Street',
      addressLine2: 'Changed Building',
      town: 'Changed Town',
      county: 'Changed County',
      postcode: 'BANANAS',
      country: 'Wales',
    })
    await addressPage.saveButton.click()

    await expect(addressPage.error('addresspostcode')).toContainText('Enter a real postcode, like AA11AA')
    await expect(addressPage.addressLine1).toHaveValue('3 Changed Street')
    await expect(addressPage.addressLine2).toHaveValue('Changed Building')
    await expect(addressPage.town).toHaveValue('Changed Town')
    await expect(addressPage.county).toHaveValue('Changed County')
    await expect(addressPage.postcode).toHaveValue('BANANAS')
    await expect(addressPage.country('Wales')).toBeChecked()
    await expect(addressPage.addressId).toHaveValue('2')
    expect(await updatedAddresses()).toEqual([])
  })

  test('will reject all address fields longer than 80 characters', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    const tooLong = 'A'.repeat(81)
    await addressPage.enterAddress({ addressLine1: tooLong, addressLine2: tooLong, town: tooLong, county: tooLong })
    await addressPage.saveButton.click()

    await expect(addressPage.error('addressline1')).toContainText(
      'Enter the first line of the address not greater than 80 characters',
    )
    await expect(addressPage.error('addressline2')).toContainText(
      'Enter the second line of the address not greater than 80 characters',
    )
    await expect(addressPage.error('addresstown')).toContainText(
      'Enter the town or city not greater than 80 characters',
    )
    await expect(addressPage.error('addresscounty')).toContainText('Enter the county not greater than 80 characters')
    await expect(addressPage.addressLine1).toHaveValue(tooLong)
    await expect(addressPage.addressLine2).toHaveValue(tooLong)
    await expect(addressPage.town).toHaveValue(tooLong)
    await expect(addressPage.county).toHaveValue(tooLong)
    expect(await updatedAddresses()).toEqual([])
  })

  test('will reset submitted values to the API address on a fresh visit', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.enterAddress({
      addressLine1: 'Unsaved street',
      addressLine2: '',
      town: 'Unsaved town',
      county: '',
      postcode: 'BANANAS',
      country: 'Scotland',
    })
    await addressPage.saveButton.click()
    await expect(addressPage.error('addresspostcode')).toBeVisible()
    await addressPage.cancelLink.click()

    await expectPrefilled(await openSecondAddress(page), secondAddress)
    expect(await updatedAddresses()).toEqual([])
  })

  test('will filter autocomplete suggestions and save the selected town and county', async ({ page }) => {
    const addressPage = await openSecondAddress(page)

    await addressPage.town.clear()
    const townSearch = page.waitForResponse(response => response.url().includes('/api/search-town?searchString=sHe'))
    await addressPage.town.pressSequentially('sHe')
    expect(await (await townSearch).json()).toEqual([
      { code: 'SHEF', description: 'Sheffield' },
      { code: 'SHEP', description: 'Shepton Mallet' },
    ])
    await expect(addressPage.townSuggestions).toHaveCount(2)
    await addressPage.townSuggestion('Shepton Mallet').click()
    await expect(addressPage.town).toHaveValue('Shepton Mallet')

    await addressPage.county.clear()
    const countySearch = page.waitForResponse(response =>
      response.url().includes('/api/search-county?searchString=yOrK'),
    )
    await addressPage.county.pressSequentially('yOrK')
    expect(await (await countySearch).json()).toEqual([
      { code: 'SY', description: 'South Yorkshire' },
      { code: 'WY', description: 'West Yorkshire' },
    ])
    await expect(addressPage.countySuggestions).toHaveCount(2)
    await addressPage.countySuggestion('West Yorkshire').click()
    await expect(addressPage.county).toHaveValue('West Yorkshire')
    await addressPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedAddresses()).toEqual([
      {
        addressLine1: secondAddress.addressLine1,
        addressLine2: secondAddress.addressLine2,
        town: 'Shepton Mallet',
        county: 'West Yorkshire',
        postcode: secondAddress.postcode,
        country: secondAddress.country,
      },
    ])
    expect(await updatedAddresses(1)).toEqual([])
  })

  test('will trim and update only the second address and show the updated details and confirmation', async ({
    page,
  }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.enterAddress({
      addressLine1: '  3 Updated Street  ',
      addressLine2: '  Updated Building  ',
      town: '  Cardiff  ',
      county: '  South Glamorgan  ',
      postcode: '  CF10 1EP  ',
      country: 'Wales',
    })
    const updatedAddress = {
      addressLine1: '3 Updated Street',
      addressLine2: 'Updated Building',
      town: 'Cardiff',
      county: 'South Glamorgan',
      postcode: 'CF10 1EP',
      country: 'Wales',
    }
    await hmppsAgencyRegisterApi.stubGetCourt({
      ...court,
      addresses: [firstAddress, courtData.address({ id: 2, ...updatedAddress })],
    })
    await addressPage.saveButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    const addresses = updated.value('Address')
    await expect(addresses).toHaveCount(2)
    await expect(addresses.first()).toContainText(firstAddress.addressLine1)
    await Promise.all(Object.values(updatedAddress).map(value => expect(addresses.last()).toContainText(value)))
    await expect(addresses.last()).not.toContainText(secondAddress.addressLine1)
    expect(await updatedAddresses()).toEqual([updatedAddress])
    expect(await updatedAddresses(1)).toEqual([])
  })

  test('will remove optional fields when they are cleared or contain only whitespace', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.enterAddress({ addressLine1: '', addressLine2: '   ', county: '   ' })
    await addressPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedAddresses()).toEqual([
      { town: secondAddress.town, postcode: secondAddress.postcode, country: secondAddress.country },
    ])
    expect(await updatedAddresses(1)).toEqual([])
  })

  test('will update the address after correcting validation errors', async ({ page }) => {
    const addressPage = await openSecondAddress(page)
    await addressPage.postcode.fill('BANANAS')
    await clearCountry(addressPage, 'England')
    await addressPage.saveButton.click()

    await expect(addressPage.error('addresspostcode')).toBeVisible()
    await expect(addressPage.error('addresscountry')).toBeVisible()
    expect(await updatedAddresses()).toEqual([])
    await addressPage.enterAddress({ postcode: 'S2 1AA', country: 'Scotland' })
    await addressPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedAddresses()).toEqual([
      {
        addressLine1: secondAddress.addressLine1,
        addressLine2: secondAddress.addressLine2,
        town: secondAddress.town,
        county: secondAddress.county,
        postcode: 'S2 1AA',
        country: 'Scotland',
      },
    ])
    expect(await updatedAddresses(1)).toEqual([])
  })
})
