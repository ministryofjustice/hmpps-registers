import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import DeleteDepartmentContactDetailsPage from '../pages/prison-register/deleteDepartmentContactDetailsPage'
import prisonData from '../../server/routes/testutils/mockPrisonData'

const prison = prisonData.prisonDetails({
  prisonId: 'MDI',
  prisonName: 'HMP Moorland',
  departments: [
    {
      type: 'SOCIAL_VISIT',
      emailAddress: 'social.visits@moorland.example.com',
      phoneNumber: '01302 111111',
      webAddress: 'https://www.example.com/moorland/visits',
    },
  ],
})

const title = 'Delete Social visits contact details for HMP Moorland'
const deleteRequests = () =>
  hmppsAgencyRegisterApi.getPrisonContactDetailsRequests({ prisonId: 'MDI', method: 'DELETE' })

test.describe('Prison register - delete department contact details', () => {
  let deletePage: DeleteDepartmentContactDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubPrisonContactDetails({ prisonId: 'MDI', method: 'DELETE' }),
    ])
    await signIn(page)
    const details = await PrisonDetailsPage.openFromHomePage(page, prison)
    await details.deleteDepartmentLink('SOCIAL_VISIT').click()
    deletePage = await DeleteDepartmentContactDetailsPage.verifyOnPage(page, title)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will show the current details', async () => {
    await expect(deletePage.details).toContainText('social.visits@moorland.example.com')
    await expect(deletePage.details).toContainText('01302 111111')
    await expect(deletePage.details).toContainText('https://www.example.com/moorland/visits')
  })

  test('will cancel without deleting', async ({ page }) => {
    await deletePage.cancelLink.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await deleteRequests()).toEqual([])
  })

  test('will delete the contact details', async ({ page }) => {
    await deletePage.deleteButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(page).toHaveURL(/\/prison-register\/details\?id=MDI&action=UPDATED/)
    expect(await deleteRequests()).toEqual([{ departmentType: 'SOCIAL_VISIT' }])
  })
})
