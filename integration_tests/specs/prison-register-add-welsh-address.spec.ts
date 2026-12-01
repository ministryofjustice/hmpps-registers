import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, { cardiffPrison } from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import WelshPrisonAddressPage from '../pages/prison-register/welshPrisonAddressPage'

const title = 'Add Welsh prison address for CFI'
const welshAddressUpdates = () =>
  findRequestBodies('PUT', '/prison-register/prison-maintenance/id/CFI/welsh-address/16')

test.describe('Prison register - add Welsh address to existing prison', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([cardiffPrison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(cardiffPrison),
      hmppsAgencyRegisterApi.stubPutWelshPrisonAddress({ prisonId: 'CFI', addressId: '16' }),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, cardiffPrison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddPage = async (page: Page) => {
    await details.addWelshAddressLink('16').click()
    return WelshPrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to the add Welsh address page', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(cardiffPrison.prisonName)
    await expect(details.addPrisonAddressLink('CFI')).toContainText('Add another address')
    await expect(details.addWelshAddressLink('16')).toContainText('Add Welsh address')

    const addPage = await openAddPage(page)
    await expect(addPage.saveButton).toBeVisible()
  })

  test('will validate the address', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.town.fill('  ')
    await addPage.saveButton.click()

    const withErrors = await WelshPrisonAddressPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Enter the town or city')
    expect(await welshAddressUpdates()).toEqual([])
  })

  test('will add the Welsh address and confirm the update', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.addressLine1.fill('Heol Knox')
    await addPage.addressLine2.fill('Hollybush')
    await addPage.town.fill('Caerdydd')
    await addPage.county.fill('Glamorgan')
    await addPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, cardiffPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await welshAddressUpdates()).toEqual([
      {
        addressLine1InWelsh: 'Heol Knox',
        addressLine2InWelsh: 'Hollybush',
        townInWelsh: 'Caerdydd',
        countyInWelsh: 'Glamorgan',
        countryInWelsh: 'Cymru',
      },
    ])
  })

  test('will accept a Welsh address with only the town', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.town.fill('Caerdydd')
    await addPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, cardiffPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await welshAddressUpdates()).toEqual([
      {
        addressLine1InWelsh: '',
        addressLine2InWelsh: '',
        townInWelsh: 'Caerdydd',
        countyInWelsh: '',
        countryInWelsh: 'Cymru',
      },
    ])
  })
})
