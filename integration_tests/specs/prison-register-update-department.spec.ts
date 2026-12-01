import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import DepartmentContactDetailsPage from '../pages/prison-register/departmentContactDetailsPage'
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

const title = 'Update Social visits contact details for HMP Moorland'
const updateRequests = () => hmppsAgencyRegisterApi.getPrisonContactDetailsRequests({ prisonId: 'MDI', method: 'PUT' })

test.describe('Prison register - update department contact details', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubPrisonContactDetails({ prisonId: 'MDI', method: 'PUT' }),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, prison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openUpdatePage = async (page: Page) => {
    await details.updateDepartmentLink('SOCIAL_VISIT').click()
    return DepartmentContactDetailsPage.verifyOnPage(page, title)
  }

  test('will prefill current values', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.emailAddress).toHaveValue('social.visits@moorland.example.com')
    await expect(updatePage.phoneNumber).toHaveValue('01302 111111')
    await expect(updatePage.webAddress).toHaveValue('https://www.example.com/moorland/visits')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/prison-register/details?id=MDI')
  })

  test('will cancel without updating', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cancelLink.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updateRequests()).toEqual([])
  })

  test('will reject invalid values, retain input and allow correction', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.fill('not-an-email')
    await updatePage.phoneNumber.fill('abc')
    await updatePage.webAddress.fill('not a url')
    await updatePage.saveButton.click()

    const withErrors = await DepartmentContactDetailsPage.verifyOnPage(page, title)
    await expect(withErrors.error.filter({ hasText: 'Enter a valid email address' })).toHaveCount(1)
    await expect(withErrors.error).toHaveCount(3)
    await expect(withErrors.emailAddress).toHaveValue('not-an-email')
    expect(await updateRequests()).toEqual([])

    await withErrors.emailAddress.fill('new@moorland.example.com')
    await withErrors.phoneNumber.fill('+44 1302 222222')
    await withErrors.webAddress.fill('https://new.example.com')
    await withErrors.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(page).toHaveURL(/\/prison-register\/details\?id=MDI&action=UPDATED/)
    expect(await updateRequests()).toEqual([
      {
        type: 'SOCIAL_VISIT',
        emailAddress: 'new@moorland.example.com',
        phoneNumber: '+44 1302 222222',
        webAddress: 'https://new.example.com',
      },
    ])
  })

  test('will allow all fields to be cleared', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.clear()
    await updatePage.phoneNumber.clear()
    await updatePage.webAddress.clear()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updateRequests()).toHaveLength(1)
  })

  test('will display API errors', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubPrisonContactDetails({
      prisonId: 'MDI',
      method: 'PUT',
      status: 400,
      userMessage: 'Contact details could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.saveButton.click()

    const withErrors = await DepartmentContactDetailsPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Contact details could not be updated')
  })
})
