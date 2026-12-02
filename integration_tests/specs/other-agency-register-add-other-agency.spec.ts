import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { otherAgencyRegister } from '../pages/components/agencyListPage'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AddAgencyStepPage, {
  type AddAgencyReferenceField,
  sharedStepTitles,
} from '../pages/components/create/addAgencyStepPage'
import AddAgencyCheckAnswersPage from '../pages/components/create/addAgencyCheckAnswersPage'
import otherAgencyData from '../../server/routes/testutils/mockOtherAgencyData'
import { OtherAgency } from '../../server/@types/prisonRegister'

const existingAgency = otherAgencyData.otherAgency({
  agencyId: 'SHFAG',
  agencyName: 'Sheffield Agency',
})

const detailsTitle = 'Enter other agency details'
const agencyTypeTitle = 'Select agency type'

type ReferenceAnswer = { search: string; code: string; description: string }
type ReferenceAnswers = Partial<Record<AddAgencyReferenceField, ReferenceAnswer>>
type Answers = {
  agencyId: string
  agencyName: string
  description?: string
  agencyType?: string
  cjitCode?: string
  accessibleAccess?: string
} & ReferenceAnswers

const fullAnswers: Answers = {
  agencyId: 'NEWAG',
  agencyName: 'New Agency',
  description: 'A brand new other agency',
  agencyType: 'AIRPORT',
  cjitCode: 'C00NW00',
  accessibleAccess: 'WHEELCHAIR_ACCESS',
  area: { search: 'South', code: 'SY', description: 'South Yorkshire' },
  region: { search: 'North', code: 'NE', description: 'North East' },
  geographicalArea: { search: 'West', code: 'SW', description: 'South West' },
  localAuthority: { search: 'Leeds', code: 'LEED', description: 'Leeds' },
  payrollRegion: { search: 'North', code: 'NE', description: 'North East' },
}

const fullPayload = {
  agencyId: 'NEWAG',
  agencyName: 'New Agency',
  description: 'A brand new other agency',
  otherAgencyType: 'AIRPORT',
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

const createdAgency = (agencyId: string, agencyName: string): OtherAgency =>
  otherAgencyData.otherAgency({
    agencyId,
    agencyName,
    active: true,
    addresses: [],
    emailAddresses: [],
    phoneNumbers: [],
  })

const createRequests = () => hmppsAgencyRegisterApi.getCreatedOtherAgency()

/** Makes the ID free until the other agency is created, after which it can be read back */
const stubNewAgency = async (agencyId: string, agencyName: string) => {
  const agency = createdAgency(agencyId, agencyName)
  await hmppsAgencyRegisterApi.stubOtherAgencyIdAvailable(agency)
  await hmppsAgencyRegisterApi.stubCreateOtherAgency(agency)
}

const verifyCheckAnswers = (page: Page) =>
  AddAgencyCheckAnswersPage.verifyOnPage(
    page,
    'Check your answers before adding an other agency',
    'create-other-agency-button',
  )

const journeyPath = (journeyId: string, step: string) => `/other-agency-register/create/${journeyId}/${step}`

const expectPath = (page: Page, pathname: string) => expect.poll(() => new URL(page.url()).pathname).toBe(pathname)

/** Starts a new journey from the register and returns its ID, which is part of every step's URL */
const startJourney = async (page: Page): Promise<string> => {
  await page.goto('/other-agency-register')
  await (await AgencyListPage.verifyOnPage(page, otherAgencyRegister)).addLink.click()
  await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await expect(page).toHaveURL(/\/other-agency-register\/create\/[0-9a-f-]{36}\/details$/)
  return new URL(page.url()).pathname.split('/')[3]
}

const enterDetails = async (page: Page, answers: Pick<Answers, 'agencyId' | 'agencyName' | 'description'>) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await step.input('agencyId').fill(answers.agencyId)
  await step.input('agencyName').fill(answers.agencyName)
  await step.input('description').fill(answers.description ?? '')
  await step.continueButton.click()
}

/** Chooses an agency type, or leaves the question unanswered when there is no value */
const selectAgencyType = async (page: Page, value?: string) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, agencyTypeTitle)
  if (value) await step.option('agencyType', value).check()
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
  await selectAgencyType(page, answers.agencyType)
  await enterCjitCode(page, answers.cjitCode)
  await selectAccessibleAccess(page, answers.accessibleAccess)
  await selectReferences(page, answers)
  return verifyCheckAnswers(page)
}

test.describe('Other agency register - add other agency', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetOtherAgencies([existingAgency]),
      hmppsAgencyRegisterApi.stubGetOtherAgency(existingAgency),
      hmppsAgencyRegisterApi.stubAgencyIdUsed({
        agencyId: existingAgency.agencyId,
        name: existingAgency.agencyName,
        legacyType: 'PECS',
      }),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubGetRegions(regions),
      hmppsAgencyRegisterApi.stubGetLocalAuthorities(localAuthorities),
      hmppsAgencyRegisterApi.stubGetPayrollRegions(payrollRegions),
    ])
    await stubNewAgency('NEWAG', 'New Agency')
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will add an other agency with every field and show the created agency', async ({ page }) => {
    await page.goto('/other-agency-register')
    const list = await AgencyListPage.verifyOnPage(page, otherAgencyRegister)
    await expect(list.addLink).toHaveAttribute('href', '/other-agency-register/create/start')
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))

    await expect(checkAnswers.value('agencyId')).toContainText('NEWAG')
    await expect(checkAnswers.value('agencyName')).toContainText('New Agency')
    await expect(checkAnswers.value('description')).toContainText('A brand new other agency')
    await expect(checkAnswers.value('agencyType')).toContainText('Airport')
    await expect(checkAnswers.value('cjitCode')).toContainText('C00NW00')
    await expect(checkAnswers.value('accessibleAccess')).toContainText('Has wheelchair access')
    await expect(checkAnswers.value('area')).toContainText('South Yorkshire')
    await expect(checkAnswers.value('region')).toContainText('North East')
    await expect(checkAnswers.value('geographicalArea')).toContainText('South West')
    await expect(checkAnswers.value('localAuthority')).toContainText('Leeds')
    await expect(checkAnswers.value('payrollRegion')).toContainText('North East')
    expect(await createRequests()).toEqual([])

    await expect(checkAnswers.createButton).toContainText('Confirm and add other agency')
    await checkAnswers.createButton.click()

    const details = await AgencyDetailsPage.verifyOnPage(page, 'New Agency')
    await expect(page).toHaveURL(/\/other-agency-register\/details\?id=NEWAG&action=CREATED/)
    await expect(details.createdConfirmation).toContainText('Other agency has been added successfully')
    await expect(details.link('add-address-link')).toBeVisible()
    await expect(details.link('add-phone-number-link')).toBeVisible()
    expect(await createRequests()).toEqual([fullPayload])
  })

  test('will omit optional answers from the create request', async ({ page }) => {
    await stubNewAgency('NEWL', 'New Local Office')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, {
      agencyId: 'NEWL',
      agencyName: 'New Local Office',
      agencyType: 'PECS',
    })
    await expect(checkAnswers.value('cjitCode')).toContainText('Not provided')
    await expect(checkAnswers.value('accessibleAccess')).toContainText("Don't know")
    await checkAnswers.createButton.click()

    await AgencyDetailsPage.verifyOnPage(page, 'New Local Office')
    expect(await createRequests()).toEqual([
      {
        agencyId: 'NEWL',
        agencyName: 'New Local Office',
        otherAgencyType: 'PECS',
        active: true,
        addresses: [],
        emailAddresses: [],
        phoneNumbers: [],
      },
    ])
  })

  test('will prefill answers from change links and return directly to check answers', async ({ page }) => {
    await stubNewAgency('NEWM', 'Changed Office Name')
    const journeyId = await startJourney(page)
    await completeJourney(page, fullAnswers)
    const backOnCheckAnswers = async () => {
      await expectPath(page, journeyPath(journeyId, 'check-answers'))
      return verifyCheckAnswers(page)
    }

    await (await verifyCheckAnswers(page)).changeLink('agencyId').click()
    await expect((await AddAgencyStepPage.verifyOnPage(page, detailsTitle)).input('agencyId')).toHaveValue('NEWAG')
    await enterDetails(page, {
      agencyId: 'NEWM',
      agencyName: 'Changed Office Name',
      description: 'Changed description',
    })
    await expect((await backOnCheckAnswers()).value('agencyName')).toContainText('Changed Office Name')

    await (await verifyCheckAnswers(page)).changeLink('area').click()
    const area = (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)).reference('area')
    await expect(area.input).toHaveValue('South Yorkshire')
    await expect(area.code).toHaveValue('SY')
    await selectReference(page, 'area', { search: 'West', code: 'SW', description: 'South West' })
    await expect((await backOnCheckAnswers()).value('area')).toContainText('South West')

    await (await verifyCheckAnswers(page)).createButton.click()
    await AgencyDetailsPage.verifyOnPage(page, 'Changed Office Name')
    expect(await createRequests()).toEqual([
      {
        ...fullPayload,
        agencyId: 'NEWM',
        agencyName: 'Changed Office Name',
        description: 'Changed description',
        areaCode: 'SW',
      },
    ])
  })

  test('will preserve answers when navigating back and can be cancelled', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)
    await (await AddAgencyStepPage.verifyOnPage(page, agencyTypeTitle)).backLink.click()

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expect(details.input('agencyId')).toHaveValue('NEWAG')
    await expect(details.input('agencyName')).toHaveValue('New Agency')

    await details.cancelLink.click()
    await AgencyListPage.verifyOnPage(page, otherAgencyRegister)
    expect(await createRequests()).toEqual([])
  })

  test('will validate other agency details and retain entered values', async ({ page }) => {
    await startJourney(page)
    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await details.continueButton.click()

    await expect(details.errorSummary).toBeVisible()
    await expect(details.error('agencyId')).toBeVisible()
    await expect(details.error('agencyName')).toBeVisible()
    await expect(details.error('description')).toHaveCount(0)

    await details.input('agencyId').fill('A')
    await details.input('agencyName').fill('N'.repeat(41))
    await details.input('description').fill('D'.repeat(3001))
    await details.continueButton.click()

    // the description error is only on the page shown after this submission
    await expect(details.error('description')).toBeVisible()
    await expect(details.error('agencyId')).toBeVisible()
    await expect(details.error('agencyName')).toBeVisible()
    await expect(details.input('agencyId')).toHaveValue('A')

    await enterDetails(page, { agencyId: 'NEWAG', agencyName: 'N'.repeat(40) })
    await AddAgencyStepPage.verifyOnPage(page, agencyTypeTitle)
  })

  test('will reject an ID already in use and show the agency name', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, {
      agencyId: existingAgency.agencyId,
      agencyName: 'Duplicate Office',
    })

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    const message = `This agency ID is already used by ${existingAgency.agencyName}`
    await expect(details.error('agencyId')).toContainText(message)
    await expect(details.errorSummary).toContainText(message)
    await expect(details.input('agencyName')).toHaveValue('Duplicate Office')
    expect(await createRequests()).toEqual([])
  })

  test('will validate the agency type, CJIT code and reference data selections', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)

    const agencyType = await AddAgencyStepPage.verifyOnPage(page, agencyTypeTitle)
    await agencyType.continueButton.click()
    await expect(agencyType.error('agencyType')).toContainText('Select an agency type')
    await selectAgencyType(page, 'PECS')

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
    await hmppsAgencyRegisterApi.stubCreateOtherAgencyError('Other agency could not be created')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await checkAnswers.createButton.click()

    await expect(checkAnswers.errorSummary).toContainText('Other agency could not be created')
    await verifyCheckAnswers(page)
    await expect(checkAnswers.value('agencyName')).toContainText('New Agency')
  })
})
