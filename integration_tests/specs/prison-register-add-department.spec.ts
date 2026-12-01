import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import DepartmentContactDetailsPage from '../pages/prison-register/departmentContactDetailsPage'
import prisonData from '../../server/routes/testutils/mockPrisonData'

const prison = prisonData.prisonDetails({
  prisonId: 'MDI',
  prisonName: 'HMP Moorland',
  departments: [{ type: 'SOCIAL_VISIT', emailAddress: 'social.visits@moorland.example.com' }],
})

const title = 'Add contact details for HMP Moorland'
const createRequests = () => hmppsAgencyRegisterApi.getPrisonContactDetailsRequests({ prisonId: 'MDI', method: 'POST' })

test.describe('Prison register - add department contact details', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubPrisonContactDetails({ prisonId: 'MDI', method: 'POST' }),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, prison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddPage = async (page: Page) => {
    await details.addDepartmentLink.click()
    return DepartmentContactDetailsPage.verifyOnPage(page, title)
  }

  test('will only offer department types not already present', async ({ page }) => {
    const addPage = await openAddPage(page)
    await expect(addPage.departmentType('SOCIAL_VISIT')).toHaveCount(0)
    await expect(addPage.departmentType('OFFICIAL_VISIT')).toBeVisible()
  })

  test('will cancel without creating', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.cancelLink.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await createRequests()).toEqual([])
  })

  test('will require a type and validate fields', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('bad')
    await addPage.phoneNumber.fill('abc')
    await addPage.webAddress.fill('nope')
    await addPage.saveButton.click()

    const withErrors = await DepartmentContactDetailsPage.verifyOnPage(page, title)
    await expect(withErrors.error).toHaveCount(4)
    await expect(withErrors.emailAddress).toHaveValue('bad')
    expect(await createRequests()).toEqual([])
  })

  test('will create contact details', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.departmentType('OFFICIAL_VISIT').check()
    await addPage.emailAddress.fill('official@moorland.example.com')
    await addPage.phoneNumber.fill('01302 333333')
    await addPage.webAddress.fill('https://official.example.com')
    await addPage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(page).toHaveURL(/\/prison-register\/details\?id=MDI&action=UPDATED/)
    expect(await createRequests()).toEqual([
      {
        type: 'OFFICIAL_VISIT',
        emailAddress: 'official@moorland.example.com',
        phoneNumber: '01302 333333',
        webAddress: 'https://official.example.com',
      },
    ])
  })

  test('will allow empty fields', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.departmentType('PRISON').check()
    await addPage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await createRequests()).toHaveLength(1)
  })

  test('will display API errors', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubPrisonContactDetails({
      prisonId: 'MDI',
      method: 'POST',
      status: 400,
      userMessage: 'Contact details already exist',
    })
    const addPage = await openAddPage(page)
    await addPage.departmentType('PRISON').check()
    await addPage.saveButton.click()

    const withErrors = await DepartmentContactDetailsPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Contact details already exist')
  })
})
