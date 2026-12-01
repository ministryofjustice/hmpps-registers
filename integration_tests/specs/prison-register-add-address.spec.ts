import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  albanyPrison,
  belmarshPrison,
  moorlandPrison,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import PrisonAddressPage from '../pages/prison-register/prisonAddressPage'

const title = 'Add prison address for MDI'
const addedAddresses = () => findRequestBodies('POST', '/prison-register/prison-maintenance/id/MDI/address')

test.describe('Prison register - add address to existing prison', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([
        albanyPrison,
        { ...belmarshPrison, active: false },
        moorlandPrison,
      ]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(moorlandPrison),
      hmppsAgencyRegisterApi.stubAddPrisonAddress(),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddPage = async (page: Page) => {
    await details.addPrisonAddressLink('MDI').click()
    return PrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to the add address page', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(moorlandPrison.prisonName)
    await expect(details.addPrisonAddressLink('MDI')).toContainText('Add another address')

    const addPage = await openAddPage(page)
    await expect(addPage.saveButton).toBeVisible()
  })

  test('will validate the address', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.town.fill('  ')
    await addPage.saveButton.click()

    const withErrors = await PrisonAddressPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Enter the town or city')
    expect(await addedAddresses()).toEqual([])
  })

  test('will add the address and confirm the update', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({
      addressLine1: 'Vulcan way',
      addressLine2: 'Hatfield Woodhouse',
      town: 'Doncaster',
      county: 'South Yorkshire',
      postcode: 'DN7 6BB',
      country: 'England',
    })
    await addPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, moorlandPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await addedAddresses()).toEqual([
      {
        addressLine1: 'Vulcan way',
        addressLine2: 'Hatfield Woodhouse',
        town: 'Doncaster',
        county: 'South Yorkshire',
        postcode: 'DN7 6BB',
        country: 'England',
      },
    ])
  })

  test('will accept an address with only the required fields', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.enterAddress({ town: 'Doncaster', postcode: 'DN7 6BB', country: 'England' })
    await addPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, moorlandPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await addedAddresses()).toEqual([{ town: 'Doncaster', postcode: 'DN7 6BB', country: 'England' }])
  })
})
