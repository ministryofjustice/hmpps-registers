import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  albanyPrison,
  belmarshPrison,
  moorlandPrison,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequests } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import DeletePrisonAddressPage from '../pages/prison-register/deletePrisonAddressPage'

const address = moorlandPrison.addresses[0]
const title = 'Address to be removed for prison: MDI'
const deleteRequests = () => findRequests('DELETE', `/prison-register/prison-maintenance/id/MDI/address/${address.id}`)

test.describe('Prison register - delete prison address', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([
        albanyPrison,
        { ...belmarshPrison, active: false },
        moorlandPrison,
      ]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(moorlandPrison),
      hmppsAgencyRegisterApi.stubGetPrisonAddress(address),
      hmppsAgencyRegisterApi.stubDeletePrisonAddress(),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openDeletePage = async (page: Page) => {
    await details.deletePrisonAddressLink(`${address.id}`).click()
    return DeletePrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to a confirmation page showing the address', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(moorlandPrison.prisonName)
    await expect(details.deletePrisonAddressLink(`${address.id}`)).toContainText('Delete')

    const deletePage = await openDeletePage(page)
    await expect(deletePage.address).toContainText(address.addressLine1)
    await expect(deletePage.address).toContainText(address.postcode)
    expect(await deleteRequests()).toHaveLength(0)
  })

  test('will delete the address once confirmed', async ({ page }) => {
    const deletePage = await openDeletePage(page)
    await deletePage.deleteButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, moorlandPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await deleteRequests()).toHaveLength(1)
  })
})
