import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { approvedPremisesRegister } from '../pages/components/agencyListPage'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AddAgencyStepPage, {
  type AddAgencyReferenceField,
  sharedStepTitles,
} from '../pages/components/create/addAgencyStepPage'
import AddAgencyCheckAnswersPage from '../pages/components/create/addAgencyCheckAnswersPage'
import approvedPremisesData from '../../server/routes/testutils/mockApprovedPremisesData'
import { ApprovedPremises } from '../../server/@types/prisonRegister'

const existingPremises = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'SHFAP',
  approvedPremisesName: 'Sheffield Approved Premises',
})

const detailsTitle = 'Enter approved premises details'

type ReferenceAnswer = { search: string; code: string; description: string }
type ReferenceAnswers = Partial<Record<AddAgencyReferenceField, ReferenceAnswer>>
type Answers = {
  approvedPremisesId: string
  approvedPremisesName: string
  description?: string
  contact?: string
  cjitCode?: string
  accessibleAccess?: string
} & ReferenceAnswers

const fullAnswers: Answers = {
  approvedPremisesId: 'NEWPO',
  approvedPremisesName: 'New Approved Premises',
  description: 'A brand new approved premises',
  contact: 'Front desk',
  cjitCode: 'C00NW00',
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  area: { search: 'South', code: 'SY', description: 'South Yorkshire' },
  region: { search: 'North', code: 'NE', description: 'North East' },
  geographicalArea: { search: 'West', code: 'SW', description: 'South West' },
  localAuthority: { search: 'Leeds', code: 'LEED', description: 'Leeds' },
  payrollRegion: { search: 'North', code: 'NE', description: 'North East' },
}

const fullPayload = {
  approvedPremisesId: 'NEWPO',
  approvedPremisesName: 'New Approved Premises',
  description: 'A brand new approved premises',
  contact: 'Front desk',
  active: true,
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  cjitCode: 'C00NW00',
  areaCode: 'SY',
  regionCode: 'NE',
  geographicalAreaCode: 'SW',
  localAuthorityCode: 'LEED',
  payrollRegionCode: 'NE',
  addresses: [],
  emailAddresses: [],
  phoneNumbers: [],
}

const createdPremises = (approvedPremisesId: string, approvedPremisesName: string): ApprovedPremises =>
  approvedPremisesData.approvedPremises({
    approvedPremisesId,
    approvedPremisesName,
    active: true,
    addresses: [],
    emailAddresses: [],
    phoneNumbers: [],
  })

const createRequests = () => hmppsAgencyRegisterApi.getCreatedApprovedPremises()

/** Makes the ID free until the approved premises is created, after which it can be read back */
const stubNewPremises = async (approvedPremisesId: string, approvedPremisesName: string) => {
  const premises = createdPremises(approvedPremisesId, approvedPremisesName)
  await hmppsAgencyRegisterApi.stubApprovedPremisesIdAvailable(premises)
  await hmppsAgencyRegisterApi.stubCreateApprovedPremises(premises)
}

const verifyCheckAnswers = (page: Page) =>
  AddAgencyCheckAnswersPage.verifyOnPage(
    page,
    'Check your answers before adding a approved premises',
    'create-approved-premises-button',
  )

const journeyPath = (journeyId: string, step: string) => `/approved-premises-register/create/${journeyId}/${step}`

const expectPath = (page: Page, pathname: string) => expect.poll(() => new URL(page.url()).pathname).toBe(pathname)

/** Starts a new journey from the register and returns its ID, which is part of every step's URL */
const startJourney = async (page: Page): Promise<string> => {
  await page.goto('/approved-premises-register')
  await (await AgencyListPage.verifyOnPage(page, approvedPremisesRegister)).addLink.click()
  await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await expect(page).toHaveURL(/\/approved-premises-register\/create\/[0-9a-f-]{36}\/details$/)
  return new URL(page.url()).pathname.split('/')[3]
}

const enterDetails = async (
  page: Page,
  answers: Pick<Answers, 'approvedPremisesId' | 'approvedPremisesName' | 'description' | 'contact'>,
) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await step.input('approvedPremisesId').fill(answers.approvedPremisesId)
  await step.input('approvedPremisesName').fill(answers.approvedPremisesName)
  await step.input('description').fill(answers.description ?? '')
  await step.input('contact').fill(answers.contact ?? '')
  await step.continueButton.click()
}

const enterCjitCode = async (page: Page, value?: string) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
  await step.input('cjitCode').fill(value ?? '')
  await step.continueButton.click()
}

/** Chooses an option, or leaves the question unanswered when there is no value */
const selectAccessibleAccess = async (page: Page, value?: string) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.accessibleAccess)
  if (value) await step.option('accessibleAccess', value).check()
  await step.continueButton.click()
}

/** Chooses a suggestion from the autocomplete, or leaves the field empty when there is no answer */
const selectReference = async (page: Page, field: AddAgencyReferenceField, answer?: ReferenceAnswer) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles[field])
  const reference = step.reference(field)
  await reference.input.clear()
  if (answer) {
    await reference.input.pressSequentially(answer.search)
    await reference.suggestion(answer.description).click()
    await expect(reference.code).toHaveValue(answer.code)
  }
  await step.continueButton.click()
}

const selectReferences = async (page: Page, answers: ReferenceAnswers) => {
  await selectReference(page, 'area', answers.area)
  await selectReference(page, 'region', answers.region)
  await selectReference(page, 'geographicalArea', answers.geographicalArea)
  await selectReference(page, 'localAuthority', answers.localAuthority)
  await selectReference(page, 'payrollRegion', answers.payrollRegion)
}

const completeJourney = async (page: Page, answers: Answers) => {
  await enterDetails(page, answers)
  await enterCjitCode(page, answers.cjitCode)
  await selectAccessibleAccess(page, answers.accessibleAccess)
  await selectReferences(page, answers)
  return verifyCheckAnswers(page)
}

test.describe('Approved premises register - add approved premises', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetAllApprovedPremises([existingPremises]),
      hmppsAgencyRegisterApi.stubGetApprovedPremises(existingPremises),
      hmppsAgencyRegisterApi.stubAgencyIdUsed({
        agencyId: existingPremises.approvedPremisesId,
        name: existingPremises.approvedPremisesName,
        legacyType: 'APPROVED_PREMISES',
      }),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubGetRegions(regions),
      hmppsAgencyRegisterApi.stubGetLocalAuthorities(localAuthorities),
      hmppsAgencyRegisterApi.stubGetPayrollRegions(payrollRegions),
    ])
    await stubNewPremises('NEWPO', 'New Approved Premises')
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will add an approved premises with every field and show the created premises', async ({ page }) => {
    await page.goto('/approved-premises-register')
    const list = await AgencyListPage.verifyOnPage(page, approvedPremisesRegister)
    await expect(list.addLink).toHaveAttribute('href', '/approved-premises-register/create/start')
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))

    await expect(checkAnswers.value('approvedPremisesId')).toContainText('NEWPO')
    await expect(checkAnswers.value('approvedPremisesName')).toContainText('New Approved Premises')
    await expect(checkAnswers.value('description')).toContainText('A brand new approved premises')
    await expect(checkAnswers.value('contact')).toContainText('Front desk')
    await expect(checkAnswers.value('cjitCode')).toContainText('C00NW00')
    await expect(checkAnswers.value('accessibleAccess')).toContainText('Has wheelchair access')
    await expect(checkAnswers.value('area')).toContainText('South Yorkshire')
    await expect(checkAnswers.value('region')).toContainText('North East')
    await expect(checkAnswers.value('geographicalArea')).toContainText('South West')
    await expect(checkAnswers.value('localAuthority')).toContainText('Leeds')
    await expect(checkAnswers.value('payrollRegion')).toContainText('North East')
    expect(await createRequests()).toEqual([])

    await expect(checkAnswers.createButton).toContainText('Confirm and add approved premises')
    await checkAnswers.createButton.click()

    const details = await AgencyDetailsPage.verifyOnPage(page, 'New Approved Premises')
    await expect(page).toHaveURL(/\/approved-premises-register\/details\?id=NEWPO&action=CREATED/)
    await expect(details.createdConfirmation).toContainText('Approved premises has been added successfully')
    await expect(details.link('add-address-link')).toBeVisible()
    await expect(details.link('add-phone-number-link')).toBeVisible()
    expect(await createRequests()).toEqual([fullPayload])
  })

  test('will omit optional answers from the create request', async ({ page }) => {
    await stubNewPremises('NEWL', 'New Local Premises')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, {
      approvedPremisesId: 'NEWL',
      approvedPremisesName: 'New Local Premises',
    })
    await expect(checkAnswers.value('cjitCode')).toContainText('Not provided')
    await expect(checkAnswers.value('accessibleAccess')).toContainText("Don't know")
    await checkAnswers.createButton.click()

    await AgencyDetailsPage.verifyOnPage(page, 'New Local Premises')
    expect(await createRequests()).toEqual([
      {
        approvedPremisesId: 'NEWL',
        approvedPremisesName: 'New Local Premises',
        active: true,
        addresses: [],
        emailAddresses: [],
        phoneNumbers: [],
      },
    ])
  })

  test('will prefill answers from change links and return directly to check answers', async ({ page }) => {
    await stubNewPremises('NEWM', 'Changed Premises Name')
    const journeyId = await startJourney(page)
    await completeJourney(page, fullAnswers)
    const backOnCheckAnswers = async () => {
      await expectPath(page, journeyPath(journeyId, 'check-answers'))
      return verifyCheckAnswers(page)
    }

    await (await verifyCheckAnswers(page)).changeLink('approvedPremisesId').click()
    await expect((await AddAgencyStepPage.verifyOnPage(page, detailsTitle)).input('approvedPremisesId')).toHaveValue(
      'NEWPO',
    )
    await enterDetails(page, {
      approvedPremisesId: 'NEWM',
      approvedPremisesName: 'Changed Premises Name',
      description: 'Changed description',
      contact: 'Front desk',
    })
    await expect((await backOnCheckAnswers()).value('approvedPremisesName')).toContainText('Changed Premises Name')

    await (await verifyCheckAnswers(page)).changeLink('area').click()
    const area = (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)).reference('area')
    await expect(area.input).toHaveValue('South Yorkshire')
    await expect(area.code).toHaveValue('SY')
    await selectReference(page, 'area', { search: 'West', code: 'SW', description: 'South West' })
    await expect((await backOnCheckAnswers()).value('area')).toContainText('South West')

    await (await verifyCheckAnswers(page)).createButton.click()
    await AgencyDetailsPage.verifyOnPage(page, 'Changed Premises Name')
    expect(await createRequests()).toEqual([
      {
        ...fullPayload,
        approvedPremisesId: 'NEWM',
        approvedPremisesName: 'Changed Premises Name',
        description: 'Changed description',
        areaCode: 'SW',
      },
    ])
  })

  test('will preserve answers when navigating back and can be cancelled', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)
    await (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)).backLink.click()

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expect(details.input('approvedPremisesId')).toHaveValue('NEWPO')
    await expect(details.input('approvedPremisesName')).toHaveValue('New Approved Premises')

    await details.cancelLink.click()
    await AgencyListPage.verifyOnPage(page, approvedPremisesRegister)
    expect(await createRequests()).toEqual([])
  })

  test('will validate approved premises details and retain entered values', async ({ page }) => {
    await startJourney(page)
    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await details.continueButton.click()

    await expect(details.errorSummary).toBeVisible()
    await expect(details.error('approvedPremisesId')).toBeVisible()
    await expect(details.error('approvedPremisesName')).toBeVisible()
    await expect(details.error('description')).toHaveCount(0)

    await details.input('approvedPremisesId').fill('A')
    await details.input('approvedPremisesName').fill('N'.repeat(41))
    await details.input('description').fill('D'.repeat(3001))
    await details.input('contact').fill('C'.repeat(81))
    await details.continueButton.click()

    // the description and contact errors are only on the page shown after this submission
    await expect(details.error('description')).toBeVisible()
    await expect(details.error('contact')).toBeVisible()
    await expect(details.error('approvedPremisesId')).toBeVisible()
    await expect(details.error('approvedPremisesName')).toBeVisible()
    await expect(details.input('approvedPremisesId')).toHaveValue('A')

    await enterDetails(page, { approvedPremisesId: 'NEWPO', approvedPremisesName: 'N'.repeat(40) })
    await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
  })

  test('will reject an ID already in use and show the agency name', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, {
      approvedPremisesId: existingPremises.approvedPremisesId,
      approvedPremisesName: 'Duplicate Premises',
    })

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    const message = `This approved premises ID is already used by ${existingPremises.approvedPremisesName}`
    await expect(details.error('approvedPremisesId')).toContainText(message)
    await expect(details.errorSummary).toContainText(message)
    await expect(details.input('approvedPremisesName')).toHaveValue('Duplicate Premises')
    expect(await createRequests()).toEqual([])
  })

  test('will validate CJIT code and reference data selections', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)

    const cjit = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
    await cjit.input('cjitCode').fill('12345678')
    await cjit.continueButton.click()
    await expect(cjit.error('cjitCode')).toContainText('CJIT code must be 7 characters or fewer')
    await enterCjitCode(page, '1234567')
    await selectAccessibleAccess(page)

    const area = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)
    await area.reference('area').input.pressSequentially('Not a real area')
    await area.continueButton.click()
    await expect(area.reference('area').error).toContainText('Select a valid area from the suggestions')
  })

  test('will redirect to the first incomplete step when skipping ahead', async ({ page }) => {
    const journeyId = await startJourney(page)
    await page.goto(journeyPath(journeyId, 'check-answers'))
    await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expectPath(page, journeyPath(journeyId, 'details'))
  })

  test('will show an API error on check answers and keep the answers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCreateApprovedPremisesError('Approved premises could not be created')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await checkAnswers.createButton.click()

    await expect(checkAnswers.errorSummary).toContainText('Approved premises could not be created')
    await verifyCheckAnswers(page)
    await expect(checkAnswers.value('approvedPremisesName')).toContainText('New Approved Premises')
  })
})
