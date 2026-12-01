import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyAddressPage from '../pages/components/edit/agencyAddressPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  addresses: [courtData.address({ id: 1 })],
})

const addedAddresses = () => hmppsAgencyRegisterApi.getAddedCourtAddresses(court.courtId)

test.describe('Court register - add address to a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubAddCourtAddress(court.courtId),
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

  const openAddPage = async (page: Page) => {
    await details.addAddressLink.click()
    return AgencyAddressPage.verifyOnPage(page, 'Add', court.courtName)
  }

  test('will show a link to add an address on the court details page', async () => {
    await expect(details.addAddressLink).toContainText('Add address')
    await expect(details.addAddressLink).toHaveAttribute('href', '/court-register/address/create?id=SHFCC')
  })

  test('will allow adding an address when the court has none', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, addresses: [] })
    await page.reload()

    await openAddPage(page)
  })

  test('will navigate to an empty add address page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await expect(addPage.caption).toContainText('Add address')
    await expect(addPage.addressLine1).toHaveValue('')
    await expect(addPage.town).toHaveValue('')
    await expect(addPage.postcode).toHaveValue('')
    await expect(addPage.country('England')).not.toBeChecked()
    await expect(addPage.country('Northern Ireland')).not.toBeChecked()
    await expect(addPage.country('Scotland')).not.toBeChecked()
    await expect(addPage.country('Wales')).not.toBeChecked()
    await expect(addPage.saveButton).toContainText('Confirm and save')
    await expect(addPage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to court details without saving when cancelled', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.town.fill('Sheffield')
    await addPage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await addedAddresses()).toEqual([])
  })

  test('will retrieve matching towns and counties as you type and save the selected suggestions', async ({ page }) => {
    const addPage = await openAddPage(page)

    const townSearch = page.waitForResponse(response => response.url().includes('/api/search-town?searchString=sHe'))
    await addPage.town.pressSequentially('sHe')
    expect(await (await townSearch).json()).toEqual([
      { code: 'SHEF', description: 'Sheffield' },
      { code: 'SHEP', description: 'Shepton Mallet' },
    ])
    await expect(addPage.townSuggestions).toHaveCount(2)
    await addPage.townSuggestion('Sheffield').click()
    await expect(addPage.town).toHaveValue('Sheffield')

    const countySearch = page.waitForResponse(response =>
      response.url().includes('/api/search-county?searchString=yOrK'),
    )
    await addPage.county.pressSequentially('yOrK')
    expect(await (await countySearch).json()).toEqual([
      { code: 'SY', description: 'South Yorkshire' },
      { code: 'WY', description: 'West Yorkshire' },
    ])
    await expect(addPage.countySuggestions).toHaveCount(2)
    await addPage.countySuggestion('South Yorkshire').click()
    await expect(addPage.county).toHaveValue('South Yorkshire')

    await addPage.enterAddress({ postcode: 'S1 2BJ', country: 'England' })
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await addedAddresses()).toEqual([
      { town: 'Sheffield', county: 'South Yorkshire', postcode: 'S1 2BJ', country: 'England' },
    ])
  })

  test('will require the town, postcode and country', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.saveButton.click()

    await expect(addPage.error('addresstown')).toContainText('Enter the town or city')
    await expect(addPage.error('addresspostcode')).toContainText('Enter the postcode, like AA11AA')
    await expect(addPage.error('addresscountry')).toContainText('Select the country')
    await AgencyAddressPage.verifyOnPage(page, 'Add', court.courtName)
    await expect(page).toHaveURL(/\/court-register\/address\/create\?id=SHFCC/)
    expect(await addedAddresses()).toEqual([])
  })

  test('will reject an invalid postcode and retain the entered values', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({
      addressLine1: '1 High Street',
      town: 'Sheffield',
      postcode: 'BANANAS',
      country: 'Wales',
    })
    await addPage.saveButton.click()

    await expect(addPage.error('addresspostcode')).toContainText('Enter a real postcode, like AA11AA')
    await expect(addPage.addressLine1).toHaveValue('1 High Street')
    await expect(addPage.town).toHaveValue('Sheffield')
    await expect(addPage.postcode).toHaveValue('BANANAS')
    await expect(addPage.country('Wales')).toBeChecked()
    expect(await addedAddresses()).toEqual([])
  })

  test('will reject fields longer than 80 characters', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({
      addressLine1: 'A'.repeat(81),
      town: 'Sheffield',
      postcode: 'S1 2BJ',
      country: 'England',
    })
    await addPage.saveButton.click()

    await expect(addPage.error('addressline1')).toContainText(
      'Enter the first line of the address not greater than 80 characters',
    )
    expect(await addedAddresses()).toEqual([])
  })

  test('will not show a previously entered address when returning to the page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.town.fill('Sheffield')
    await addPage.saveButton.click()
    await expect(addPage.error('addresspostcode')).toBeVisible()
    await addPage.cancelLink.click()

    const returned = await openAddPage(page)
    await expect(returned.town).toHaveValue('')
  })

  test('will add a trimmed address with optional fields omitted and show the confirmation', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({
      addressLine1: '  1 High Street  ',
      town: '  Sheffield  ',
      postcode: 'S1 2BJ',
      country: 'England',
    })
    await hmppsAgencyRegisterApi.stubGetCourt({
      ...court,
      addresses: [
        ...court.addresses,
        courtData.address({
          id: 100,
          addressLine1: '1 High Street',
          addressLine2: null,
          town: 'Sheffield',
          county: null,
          postcode: 'S1 2BJ',
          country: 'England',
        }),
      ],
    })
    await addPage.saveButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    await expect(updated.value('Address')).toHaveCount(2)
    await expect(updated.value('Address').last()).toContainText('1 High Street')
    expect(await addedAddresses()).toEqual([
      { addressLine1: '1 High Street', town: 'Sheffield', postcode: 'S1 2BJ', country: 'England' },
    ])
  })

  test('will add the address once validation errors have been corrected', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({
      addressLine1: '1 High Street',
      addressLine2: 'City Centre',
      town: 'Sheffield',
      county: 'South Yorkshire',
      postcode: 'BANANAS',
    })
    await addPage.saveButton.click()

    await expect(addPage.error('addresspostcode')).toBeVisible()
    await expect(addPage.error('addresscountry')).toBeVisible()
    await addPage.enterAddress({ postcode: 'S1 2BJ', country: 'Scotland' })
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await addedAddresses()).toEqual([
      {
        addressLine1: '1 High Street',
        addressLine2: 'City Centre',
        town: 'Sheffield',
        county: 'South Yorkshire',
        postcode: 'S1 2BJ',
        country: 'Scotland',
      },
    ])
  })
})
