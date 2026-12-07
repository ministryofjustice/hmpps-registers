import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  albanyPrison,
  belmarshPrison,
  moorlandPrison,
} from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'

test.describe('Prison register - activate and deactivate prison', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([albanyPrison, { ...belmarshPrison }, moorlandPrison]),
      hmppsAgencyRegisterApi.stubGetPrison(moorlandPrison),
      hmppsAgencyRegisterApi.stubGetPrison(belmarshPrison),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(moorlandPrison),
      // the API always returns departments; the shared belmarshPrison stub data leaves them out
      hmppsAgencyRegisterApi.stubGetPrisonDetails({ ...belmarshPrison, departments: [] }),
      hmppsAgencyRegisterApi.stubUpdatePrison(moorlandPrison),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Can deactivate active prison', async ({ page }) => {
    const details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)

    await details.markAsInactiveButton('MDI').click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, moorlandPrison.prisonName)
    await expect(updated.deactivatedConfirmationBlock).toBeVisible()
  })

  test('Can activate an inactive prison', async ({ page }) => {
    const details = await PrisonDetailsPage.openFromHomePage(page, belmarshPrison)

    await details.markAsActiveButton('BAI').click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, belmarshPrison.prisonName)
    await expect(updated.activatedConfirmationBlock).toBeVisible()
  })
})
