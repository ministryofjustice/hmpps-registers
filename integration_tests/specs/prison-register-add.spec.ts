import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  albanyPrison,
  belmarshPrison,
  moorlandPrison,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import AllPrisonsPage from '../pages/prison-register/allPrisonsPage'
import AddNewPrisonDetailsPage from '../pages/prison-register/addNewPrisonDetailsPage'
import PrisonAddressPage from '../pages/prison-register/prisonAddressPage'
import AddNewPrisonSummaryPage from '../pages/prison-register/addNewPrisonSummaryPage'
import AddNewPrisonFinishedPage from '../pages/prison-register/addNewPrisonFinishedPage'

const addressTitle = 'Add a new prison - address details'

const doncasterAddress = {
  addressLine1: 'Vulcan way',
  addressLine2: 'Hatfield Woodhouse',
  town: 'Doncaster',
  county: 'South Yorkshire',
  postcode: 'DN7 6BB',
  country: 'England',
}

const createdPrisons = () => findRequestBodies('POST', '/prison-register/prison-maintenance')

/**
 * Enters the main details of a contracted female secure training centre run by Serco.
 * No prison is stubbed for the code TEST, so WireMock's default not found response tells the app that it is free.
 */
const enterPrisonDetails = async (page: Page, id = 'TEST') => {
  const detailsPage = await AddNewPrisonDetailsPage.verifyOnPage(page)
  await detailsPage.id.fill(id)
  await detailsPage.name.fill('Doncaster Prison')
  await detailsPage.gender('female').check()
  await detailsPage.prisonType('STC').check()
  await detailsPage.contractedYes.check()
  await detailsPage.operatorRadio(2).check()
  await detailsPage.lthseYes.check()
  await detailsPage.continueButton.click()
}

const enterAddress = async (page: Page) => {
  const addressPage = await PrisonAddressPage.verifyOnPage(page, addressTitle)
  await addressPage.enterAddress(doncasterAddress)
  await addressPage.continueButton.click()
}

test.describe('Prison register - add new prison', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([albanyPrison, belmarshPrison, moorlandPrison]),
      hmppsAgencyRegisterApi.stubGetPrison(moorlandPrison),
      hmppsAgencyRegisterApi.stubAddPrison(),
      hmppsAgencyRegisterApi.stubGetPrisonOperators([
        { id: 1, name: 'PSP' },
        { id: 2, name: 'Serco' },
      ]),
    ])
    await signIn(page)
    const allPrisons = await AllPrisonsPage.openFromHomePage(page)
    await allPrisons.addNewPrisonButton.click()
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will open the main details page, with a Welsh name field', async ({ page }) => {
    const detailsPage = await AddNewPrisonDetailsPage.verifyOnPage(page)
    await expect(detailsPage.welshName).toBeVisible()
  })

  test.describe('main details', () => {
    test('will move on to the address once valid details are entered', async ({ page }) => {
      await enterPrisonDetails(page)
      await PrisonAddressPage.verifyOnPage(page, addressTitle)
    })

    test('will keep invalid details on the page with errors', async ({ page }) => {
      const detailsPage = await AddNewPrisonDetailsPage.verifyOnPage(page)
      await detailsPage.id.fill(' ')
      await detailsPage.name.fill(' ')
      await detailsPage.continueButton.click()

      const withErrors = await AddNewPrisonDetailsPage.verifyOnPage(page)
      await expect(withErrors.errorSummary).toContainText('Enter a prison code')
      await expect(withErrors.errorSummary).toContainText('Enter a prison name')
    })

    test('will reject the code of an existing prison', async ({ page }) => {
      await enterPrisonDetails(page, 'MDI')

      const withErrors = await AddNewPrisonDetailsPage.verifyOnPage(page)
      await expect(withErrors.errorSummary).toContainText('HMP Moorland already has that code. Choose another code')
    })
  })

  test.describe('address', () => {
    test.beforeEach(async ({ page }) => {
      await enterPrisonDetails(page)
    })

    test('will move on to the summary once a valid address is entered', async ({ page }) => {
      await enterAddress(page)
      await AddNewPrisonSummaryPage.verifyOnPage(page)
    })

    test('will keep an invalid address on the page with errors', async ({ page }) => {
      const addressPage = await PrisonAddressPage.verifyOnPage(page, addressTitle)
      await addressPage.enterAddress({ addressLine1: ' ', town: ' ', county: ' ', postcode: ' ' })
      await addressPage.continueButton.click()

      const withErrors = await PrisonAddressPage.verifyOnPage(page, addressTitle)
      await expect(withErrors.errorSummary).toContainText('Enter the town or city')
      await expect(withErrors.errorSummary).toContainText('Enter the postcode')
      await expect(withErrors.errorSummary).toContainText('Select the country')
    })
  })

  test.describe('summary', () => {
    test.beforeEach(async ({ page }) => {
      await enterPrisonDetails(page)
      await enterAddress(page)
    })

    test('will show the prison details and allow them to be changed', async ({ page }) => {
      const summaryPage = await AddNewPrisonSummaryPage.verifyOnPage(page)
      await expect(summaryPage.prisonDetails).toContainText('TEST')
      await expect(summaryPage.prisonDetails).toContainText('Doncaster Prison')
      await expect(summaryPage.prisonDetails).toContainText('Secure Training Centre')
      await expect(summaryPage.prisonDetails).toContainText('Female')
      await expect(summaryPage.prisonDetails).toContainText('Contracted')
      await expect(summaryPage.prisonDetails).toContainText('Operated by Serco')

      await summaryPage.changePrisonDetailsLink.click()
      const detailsPage = await AddNewPrisonDetailsPage.verifyOnPage(page)
      await detailsPage.id.fill('TEST2')
      await detailsPage.continueButton.click()

      const changed = await AddNewPrisonSummaryPage.verifyOnPage(page)
      await expect(changed.prisonDetails).toContainText('TEST2')
    })

    test('will show the address and allow it to be changed', async ({ page }) => {
      const summaryPage = await AddNewPrisonSummaryPage.verifyOnPage(page)
      await expect(summaryPage.addressDetails).toContainText('Vulcan way')
      await expect(summaryPage.addressDetails).toContainText('Hatfield Woodhouse')
      await expect(summaryPage.addressDetails).toContainText('Doncaster')
      await expect(summaryPage.addressDetails).toContainText('South Yorkshire')
      await expect(summaryPage.addressDetails).toContainText('DN7 6BB')
      await expect(summaryPage.addressDetails).toContainText('England')

      await summaryPage.changeAddressDetailsLink.click()
      const addressPage = await PrisonAddressPage.verifyOnPage(page, addressTitle)
      await expect(addressPage.addressLine1).toHaveValue('Vulcan way')
      await addressPage.addressLine1.fill('1 Vulcan way')
      await addressPage.continueButton.click()

      const changed = await AddNewPrisonSummaryPage.verifyOnPage(page)
      await expect(changed.addressDetails).toContainText('1 Vulcan way')
    })

    test('will save the prison and confirm it', async ({ page }) => {
      const summaryPage = await AddNewPrisonSummaryPage.verifyOnPage(page)
      await summaryPage.saveButton.click()

      const finished = await AddNewPrisonFinishedPage.verifyOnPage(page)
      await expect(finished.message).toContainText('Prison saved')
      await expect(finished.message).toContainText('TEST - Doncaster Prison has been saved successfully')
      expect(await createdPrisons()).toEqual([
        {
          prisonId: 'TEST',
          prisonName: 'Doncaster Prison',
          male: false,
          female: true,
          contracted: true,
          lthse: true,
          active: true,
          prisonTypes: ['STC'],
          addresses: [doncasterAddress],
          categories: [],
          operator: { id: 2, name: 'Serco' },
        },
      ])
    })
  })
})
