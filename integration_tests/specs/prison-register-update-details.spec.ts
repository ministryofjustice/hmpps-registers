import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import UpdatePrisonDetailPage from '../pages/prison-register/updatePrisonDetailPage'
import prisonData from '../../server/routes/testutils/mockPrisonData'

const psp = { id: 1, name: 'PSP' }
const g4s = { id: 2, name: 'G4S' }
const serco = { id: 3, name: 'Serco' }

const prison = prisonData.prisonDetails({
  prisonId: 'MDI',
  prisonName: 'HMP Moorland',
  prisonNameInWelsh: '',
  active: true,
  male: false,
  female: true,
  contracted: true,
  lthse: false,
  types: [
    { code: 'HMP', description: 'His Majesty’s Prison' },
    { code: 'YOI', description: 'His Majesty’s Youth Offender Institution' },
  ],
  operators: [{ name: 'G4S' }],
  currentOperator: g4s,
})

const expectedUpdate = (changes: Record<string, unknown>) => ({
  prisonName: 'HMP Moorland',
  prisonNameInWelsh: '',
  active: true,
  male: false,
  female: true,
  contracted: true,
  lthse: false,
  prisonTypes: ['HMP', 'YOI'],
  operator: g4s,
  ...changes,
})

const updatedPrisons = () => hmppsAgencyRegisterApi.getUpdatedPrisons(prison.prisonId)

test.describe('Prison register - update main details', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrison(prison),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubUpdatePrison(prison),
      hmppsAgencyRegisterApi.stubGetPrisonOperators([psp, g4s, serco]),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, prison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows one item per row with the Welsh name as Not provided', async () => {
    await expect(details.prisonDetailsSection).toContainText('Welsh name')
    await expect(details.prisonDetailsSection).toContainText('Not provided')
    await expect(details.updateNameLink).toHaveAttribute('href', '/prison-register/name/update?id=MDI')
    await expect(details.updateDescriptionLink).toHaveAttribute('href', '/prison-register/description/update?id=MDI')
    await expect(details.updateWelshNameLink).toHaveAttribute('href', '/prison-register/welsh-name/update?id=MDI')
    await expect(details.updateGenderLink).toHaveAttribute('href', '/prison-register/gender/update?id=MDI')
    await expect(details.updatePrisonTypesLink).toHaveAttribute('href', '/prison-register/prison-types/update?id=MDI')
    await expect(details.updateContractedLink).toHaveAttribute('href', '/prison-register/contracted/update?id=MDI')
    await expect(details.updateLthseLink).toHaveAttribute('href', '/prison-register/lthse/update?id=MDI')
  })

  test('updates the name', async ({ page }) => {
    await details.updateNameLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await expect(updatePage.name).toHaveValue('HMP Moorland')
    await updatePage.name.fill('HMP Moorland New')
    await updatePage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await updatedPrisons()).toEqual([expectedUpdate({ prisonName: 'HMP Moorland New' })])
  })

  test('validates the name and retains the input', async ({ page }) => {
    await details.updateNameLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await updatePage.name.fill('A')
    await updatePage.saveButton.click()

    const withErrors = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await expect(withErrors.errorSummary).toContainText('Enter a prison name between 3 and 80 characters')
    await expect(withErrors.name).toHaveValue('A')
    expect(await updatedPrisons()).toEqual([])
  })

  test('updates the description', async ({ page }) => {
    await details.updateDescriptionLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update description for HMP Moorland')
    await expect(updatePage.description).toHaveValue('')
    await updatePage.description.fill('A category B local prison')
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ prisonDescription: 'A category B local prison' })])
  })

  test('validates the description length', async ({ page }) => {
    await details.updateDescriptionLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update description for HMP Moorland')
    await updatePage.description.fill('a'.repeat(257))
    await updatePage.saveButton.click()

    const withErrors = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update description for HMP Moorland')
    await expect(withErrors.errorSummary).toContainText('Description must be 256 characters or fewer')
    expect(await updatedPrisons()).toEqual([])
  })

  test('updates the Welsh name', async ({ page }) => {
    await details.updateWelshNameLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update Welsh name for HMP Moorland')
    await updatePage.welshName.fill('Carchar Rhosan')
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ prisonNameInWelsh: 'Carchar Rhosan' })])
  })

  test('updates gender', async ({ page }) => {
    await details.updateGenderLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update gender for HMP Moorland')
    await expect(updatePage.maleCheckbox).not.toBeChecked()
    await expect(updatePage.femaleCheckbox).toBeChecked()
    await updatePage.maleCheckbox.check()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ male: true })])
  })

  test('updates prison types', async ({ page }) => {
    await details.updatePrisonTypesLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update prison types for HMP Moorland')
    await expect(updatePage.hmpCheckbox).toBeChecked()
    await expect(updatePage.yoiCheckbox).toBeChecked()
    await updatePage.stcCheckbox.check()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ prisonTypes: ['HMP', 'YOI', 'STC'] })])
  })

  test('shows the operator for a contracted prison', async () => {
    await expect(details.prisonDetailsSection).toContainText('Operator')
    await expect(details.prisonDetailsSection).toContainText('G4S')
    await expect(details.updateOperatorLink).toHaveAttribute('href', '/prison-register/contracted/update?id=MDI')
  })

  test('preselects the current operator and shows the operators when contracted', async ({ page }) => {
    await details.updateContractedLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(
      page,
      'Update contracted status and operator for HMP Moorland',
    )
    await expect(updatePage.contractedYes).toBeChecked()
    await expect(updatePage.operatorSection).toBeVisible()
    await expect(updatePage.operatorRadio(2)).toBeChecked()
    await expect(updatePage.operatorRadio(1)).not.toBeChecked()
  })

  test('updates the operator', async ({ page }) => {
    await details.updateContractedLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(
      page,
      'Update contracted status and operator for HMP Moorland',
    )
    await updatePage.operatorRadio(3).check()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ operator: serco })])
  })

  test('hides the operators and sends PSP when not contracted', async ({ page }) => {
    await details.updateContractedLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(
      page,
      'Update contracted status and operator for HMP Moorland',
    )
    await updatePage.contractedNo.check()
    await expect(updatePage.operatorSection).toBeHidden()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ contracted: false, operator: psp })])
  })

  test('selects PSP by default when there is no current operator', async ({ page }) => {
    const unassigned = prisonData.prisonDetails({ ...prison, currentOperator: null })
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrison(unassigned),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(unassigned),
    ])

    await page.goto('/prison-register/contracted/update?id=MDI')

    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(
      page,
      'Update contracted status and operator for HMP Moorland',
    )
    await expect(updatePage.operatorRadio(1)).toBeChecked()
  })

  test('updates long term high security estate status', async ({ page }) => {
    await details.updateLthseLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(
      page,
      'Update long term high security estate status for HMP Moorland',
    )
    await expect(updatePage.lthseNo).toBeChecked()
    await updatePage.lthseYes.check()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([expectedUpdate({ lthse: true })])
  })

  test('cancels without updating', async ({ page }) => {
    await details.updateNameLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await updatePage.cancelLink.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisons()).toEqual([])
  })

  test('displays API errors and retains the input', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubUpdatePrisonError({
      prisonId: prison.prisonId,
      userMessage: 'Name could not be updated',
    })
    await details.updateNameLink.click()
    const updatePage = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await updatePage.name.fill('HMP Moorland New')
    await updatePage.saveButton.click()

    const withErrors = await UpdatePrisonDetailPage.verifyOnPage(page, 'Update name for HMP Moorland')
    await expect(withErrors.errorSummary).toContainText('Name could not be updated')
    await expect(withErrors.name).toHaveValue('HMP Moorland New')
  })
})
