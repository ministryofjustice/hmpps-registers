import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AllCourtsPage from '../pages/court-register/allCourtsPage'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AddCourtStepPage, { type AddCourtReferenceField } from '../pages/court-register/addCourtStepPage'
import AddCourtCheckAnswersPage, { type AddCourtAnswer } from '../pages/court-register/addCourtCheckAnswersPage'
import courtData from '../../server/routes/testutils/mockCourtData'
import { Court, LegacyAgencyUsage } from '../../server/@types/prisonRegister'

const existingCourt = courtData.court({ courtId: 'SHFCC', courtName: 'Sheffield Crown Court' })

type ReferenceAnswer = { search: string; code: string; description: string }
type ReferenceAnswers = Partial<Record<AddCourtReferenceField, ReferenceAnswer>>
type Answers = {
  courtId: string
  courtName: string
  description?: string
  courtType: string
  accessibleAccess: string
  cjitCode?: string
} & ReferenceAnswers

const fullReferences: Record<AddCourtReferenceField, ReferenceAnswer> = {
  area: { search: 'South', code: 'SY', description: 'South Yorkshire' },
  region: { search: 'North', code: 'NE', description: 'North East' },
  geographicalArea: { search: 'West', code: 'SW', description: 'South West' },
  localAuthority: { search: 'Leeds', code: 'LEED', description: 'Leeds' },
  payrollRegion: { search: 'North', code: 'NE', description: 'North East' },
}

const fullAnswers: Answers = {
  courtId: 'NEWCC',
  courtName: 'New Crown Court',
  description: 'A brand new Crown Court',
  courtType: 'CC',
  accessibleAccess: 'ACCESSIBLE',
  cjitCode: 'C00NW00',
  ...fullReferences,
}

const fullPayload = {
  courtId: 'NEWCC',
  courtName: 'New Crown Court',
  description: 'A brand new Crown Court',
  active: true,
  courtTypeCode: 'CC',
  accessibleAccess: 'ACCESSIBLE',
  cjitCode: 'C00NW00',
  areaCode: 'SY',
  regionCode: 'NE',
  geographicalAreaCode: 'SW',
  localAuthorityCode: 'LEED',
  payrollRegionCode: 'NE',
  addresses: [],
  phoneNumbers: [],
  emailAddresses: [],
}

const createdCourt = (courtId: string, courtName: string): Court =>
  courtData.court({ courtId, courtName, active: true, addresses: [], phoneNumbers: [], emailAddresses: [] })

const createdCourts = () => hmppsAgencyRegisterApi.getCreatedCourts()

/** Makes the court ID free until the court is created, after which the court can be read back */
const stubNewCourt = async (courtId: string, courtName: string) => {
  const court = createdCourt(courtId, courtName)
  await hmppsAgencyRegisterApi.stubCourtIdAvailable(court)
  await hmppsAgencyRegisterApi.stubCreateCourt(court)
}

const journeyPath = (journeyId: string, step: string) => `/court-register/create/${journeyId}/${step}`

const expectPath = (page: Page, pathname: string) => expect.poll(() => new URL(page.url()).pathname).toBe(pathname)

/** Starts a new journey from the court list and returns its ID, which is part of every step's URL */
const startJourney = async (page: Page): Promise<string> => {
  await page.goto('/court-register')
  await (await AllCourtsPage.verifyOnPage(page)).addCourtLink.click()
  await AddCourtStepPage.verifyOnPage(page, 'details')
  await expect(page).toHaveURL(/\/court-register\/create\/[0-9a-f-]{36}\/details$/)
  return new URL(page.url()).pathname.split('/')[3]
}

/**
 * Submits a step and waits for the next page to load. Needed when the step is shown again with errors, as the heading
 * and some errors may not change.
 */
const submitAndWait = async (page: Page, step: AddCourtStepPage) => {
  await Promise.all([page.waitForEvent('load'), step.continueButton.click()])
}

const enterDetails = async (page: Page, answers: Pick<Answers, 'courtId' | 'courtName' | 'description'>) => {
  const details = await AddCourtStepPage.verifyOnPage(page, 'details')
  await details.courtId.fill(answers.courtId)
  await details.courtName.fill(answers.courtName)
  await details.description.fill(answers.description ?? '')
  await details.continueButton.click()
}

const selectCourtType = async (page: Page, code: string) => {
  const step = await AddCourtStepPage.verifyOnPage(page, 'courtType')
  await step.courtType(code).check()
  await step.continueButton.click()
}

const selectAccessibleAccess = async (page: Page, value: string) => {
  const step = await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')
  await step.accessibleAccess(value).check()
  await step.continueButton.click()
}

const enterCjitCode = async (page: Page, value?: string) => {
  const step = await AddCourtStepPage.verifyOnPage(page, 'cjitCode')
  await step.cjitCode.fill(value ?? '')
  await step.continueButton.click()
}

/** Chooses a suggestion from the autocomplete, or leaves the field empty when there is no answer */
const selectReference = async (page: Page, field: AddCourtReferenceField, answer?: ReferenceAnswer) => {
  const step = await AddCourtStepPage.verifyOnPage(page, field)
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
  await selectCourtType(page, answers.courtType)
  await selectAccessibleAccess(page, answers.accessibleAccess)
  await enterCjitCode(page, answers.cjitCode)
  await selectReferences(page, answers)
  return AddCourtCheckAnswersPage.verifyOnPage(page)
}

/** Adds a hidden field to the current step's form, as someone tampering with the request might */
const injectHidden = (page: Page, name: string, value: string) =>
  page.locator('form', { has: page.locator('[data-qa=continue-button], [data-qa=create-court-button]') }).evaluate(
    (form, field) => {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = field.name
      input.value = field.value
      form.append(input)
    },
    { name, value },
  )

test.describe('Court register - add court', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([existingCourt]),
      hmppsAgencyRegisterApi.stubGetCourt(existingCourt),
      hmppsAgencyRegisterApi.stubAgencyIdUsed({
        agencyId: existingCourt.courtId,
        name: existingCourt.courtName,
        legacyType: 'COURT',
      }),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubGetRegions(regions),
      hmppsAgencyRegisterApi.stubGetLocalAuthorities(localAuthorities),
      hmppsAgencyRegisterApi.stubGetPayrollRegions(payrollRegions),
    ])
    await stubNewCourt('NEWCC', 'New Crown Court')
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will add a court with every field across the nine steps and show the created court', async ({ page }) => {
    await page.goto('/court-register')
    const allCourts = await AllCourtsPage.verifyOnPage(page)
    await expect(allCourts.addCourtLink).toHaveAttribute('href', '/court-register/create/start')
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))

    await expect(checkAnswers.value('courtId')).toContainText('NEWCC')
    await expect(checkAnswers.value('courtName')).toContainText('New Crown Court')
    await expect(checkAnswers.value('description')).toContainText('A brand new Crown Court')
    await expect(checkAnswers.value('courtType')).toContainText('Crown Court')
    await expect(checkAnswers.value('accessibleAccess')).toContainText('Yes, access is accessible')
    await expect(checkAnswers.value('cjitCode')).toContainText('C00NW00')
    await expect(checkAnswers.value('area')).toContainText('South Yorkshire')
    await expect(checkAnswers.value('region')).toContainText('North East')
    await expect(checkAnswers.value('geographicalArea')).toContainText('South West')
    await expect(checkAnswers.value('localAuthority')).toContainText('Leeds')
    await expect(checkAnswers.value('payrollRegion')).toContainText('North East')
    expect(await createdCourts()).toEqual([])

    await expect(checkAnswers.createCourtButton).toContainText('Confirm and add court')
    await checkAnswers.createCourtButton.click()

    const details = await CourtDetailsPage.verifyOnPage(page, 'New Crown Court')
    await expect(page).toHaveURL(/\/court-register\/details\?id=NEWCC&action=CREATED/)
    await expect(details.courtCreatedConfirmationBlock).toContainText('Court has been added successfully')
    await expect(details.addAddressLink).toBeVisible()
    await expect(details.addPhoneNumberLink).toBeVisible()
    await expect(details.addEmailAddressLink).toBeVisible()
    expect(await createdCourts()).toEqual([fullPayload])
  })

  test('will omit optional answers, including unknown accessible access, from the create request', async ({ page }) => {
    await stubNewCourt('NEWYC', 'New Youth Court')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, {
      courtId: 'NEWYC',
      courtName: 'New Youth Court',
      courtType: 'UNK',
      accessibleAccess: 'UNKNOWN',
    })
    await checkAnswers.createCourtButton.click()

    await CourtDetailsPage.verifyOnPage(page, 'New Youth Court')
    await expect(page).toHaveURL(/\/court-register\/details\?id=NEWYC&action=CREATED/)
    expect(await createdCourts()).toEqual([
      {
        courtId: 'NEWYC',
        courtName: 'New Youth Court',
        active: true,
        courtTypeCode: 'UNK',
        addresses: [],
        phoneNumbers: [],
        emailAddresses: [],
      },
    ])
  })

  test('will prefill every answer from its change link and return directly to check answers', async ({ page }) => {
    await stubNewCourt('NEWMC', 'Changed Court Name')
    const journeyId = await startJourney(page)
    await completeJourney(page, fullAnswers)

    const change = async (answer: AddCourtAnswer) => {
      const checkAnswers = await AddCourtCheckAnswersPage.verifyOnPage(page)
      await expect(checkAnswers.changeLink(answer)).toHaveAttribute('href', /change=true/)
      await checkAnswers.changeLink(answer).click()
    }
    const backOnCheckAnswers = async () => {
      await expectPath(page, journeyPath(journeyId, 'check-answers'))
      return AddCourtCheckAnswersPage.verifyOnPage(page)
    }
    const changeReference = async (field: AddCourtReferenceField, answer: ReferenceAnswer) => {
      await change(field)
      const reference = (await AddCourtStepPage.verifyOnPage(page, field)).reference(field)
      await expect(reference.input).toHaveValue(fullReferences[field].description)
      await expect(reference.code).toHaveValue(fullReferences[field].code)
      await selectReference(page, field, answer)
      await expect((await backOnCheckAnswers()).value(field)).toContainText(answer.description)
    }

    await change('courtId')
    await expect((await AddCourtStepPage.verifyOnPage(page, 'details')).courtId).toHaveValue('NEWCC')
    await enterDetails(page, { courtId: 'NEWMC', courtName: 'New Crown Court', description: 'A brand new Crown Court' })
    await expect((await backOnCheckAnswers()).value('courtId')).toContainText('NEWMC')

    await change('courtName')
    await expect((await AddCourtStepPage.verifyOnPage(page, 'details')).courtName).toHaveValue('New Crown Court')
    await enterDetails(page, {
      courtId: 'NEWMC',
      courtName: 'Changed Court Name',
      description: 'A brand new Crown Court',
    })
    await expect((await backOnCheckAnswers()).value('courtName')).toContainText('Changed Court Name')

    await change('description')
    await expect((await AddCourtStepPage.verifyOnPage(page, 'details')).description).toHaveValue(
      'A brand new Crown Court',
    )
    await enterDetails(page, { courtId: 'NEWMC', courtName: 'Changed Court Name', description: 'Changed description' })
    await expect((await backOnCheckAnswers()).value('description')).toContainText('Changed description')

    await change('courtType')
    await expect((await AddCourtStepPage.verifyOnPage(page, 'courtType')).courtType('CC')).toBeChecked()
    await selectCourtType(page, 'MC')
    await expect((await backOnCheckAnswers()).value('courtType')).toContainText('Magistrates Court')

    await change('accessibleAccess')
    await expect(
      (await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')).accessibleAccess('ACCESSIBLE'),
    ).toBeChecked()
    await selectAccessibleAccess(page, 'WHEELCHAIR_ACCESS')
    await expect((await backOnCheckAnswers()).value('accessibleAccess')).toContainText('Has wheelchair access')

    await change('cjitCode')
    await expect((await AddCourtStepPage.verifyOnPage(page, 'cjitCode')).cjitCode).toHaveValue('C00NW00')
    await enterCjitCode(page, 'C00CH00')
    await expect((await backOnCheckAnswers()).value('cjitCode')).toContainText('C00CH00')

    await changeReference('area', { search: 'West', code: 'SW', description: 'South West' })
    await changeReference('region', { search: 'West', code: 'SW', description: 'South West' })
    await changeReference('geographicalArea', { search: 'Humber', code: 'YH', description: 'Yorkshire and the Humber' })
    await changeReference('localAuthority', { search: 'Chester', code: 'CHEST', description: 'Chesterfield' })
    await changeReference('payrollRegion', { search: 'Humber', code: 'YH', description: 'Yorkshire and the Humber' })

    await (await AddCourtCheckAnswersPage.verifyOnPage(page)).createCourtButton.click()
    await CourtDetailsPage.verifyOnPage(page, 'Changed Court Name')
    await expect(page).toHaveURL(/\/court-register\/details\?id=NEWMC&action=CREATED/)
    expect(await createdCourts()).toEqual([
      {
        ...fullPayload,
        courtId: 'NEWMC',
        courtName: 'Changed Court Name',
        description: 'Changed description',
        courtTypeCode: 'MC',
        accessibleAccess: 'WHEELCHAIR_ACCESS',
        cjitCode: 'C00CH00',
        areaCode: 'SW',
        regionCode: 'SW',
        geographicalAreaCode: 'YH',
        localAuthorityCode: 'CHEST',
        payrollRegionCode: 'YH',
      },
    ])
  })

  test('will preserve answers when navigating back through the journey', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)
    await selectCourtType(page, 'CC')

    await (await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')).backLink.click()
    const courtType = await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await expect(courtType.courtType('CC')).toBeChecked()
    await courtType.backLink.click()

    const details = await AddCourtStepPage.verifyOnPage(page, 'details')
    await expect(details.courtId).toHaveValue('NEWCC')
    await expect(details.courtName).toHaveValue('New Crown Court')
    await expect(details.description).toHaveValue('A brand new Crown Court')
    await details.continueButton.click()

    const courtTypeAgain = await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await expect(courtTypeAgain.courtType('CC')).toBeChecked()
    await courtTypeAgain.continueButton.click()
    await selectAccessibleAccess(page, 'ACCESSIBLE')
    await enterCjitCode(page, 'C00NW00')
    await selectReferences(page, fullReferences)

    await (await AddCourtCheckAnswersPage.verifyOnPage(page)).backLink.click()
    const payrollRegion = await AddCourtStepPage.verifyOnPage(page, 'payrollRegion')
    await expect(payrollRegion.reference('payrollRegion').input).toHaveValue('North East')
    await expect(payrollRegion.reference('payrollRegion').code).toHaveValue('NE')
    await payrollRegion.backLink.click()
    const localAuthority = await AddCourtStepPage.verifyOnPage(page, 'localAuthority')
    await expect(localAuthority.reference('localAuthority').input).toHaveValue('Leeds')
    expect(await createdCourts()).toEqual([])
  })

  test('will validate the court details and retain entered values', async ({ page }) => {
    await startJourney(page)
    const details = await AddCourtStepPage.verifyOnPage(page, 'details')
    await submitAndWait(page, details)

    await expect(details.errorSummary).toBeVisible()
    await expect(details.courtIdError).toBeVisible()
    await expect(details.courtNameError).toBeVisible()
    await expect(details.descriptionError).toHaveCount(0)

    // too short, too long and too long
    await details.courtId.fill('A')
    await details.courtName.fill('N'.repeat(41))
    await details.description.fill('D'.repeat(3001))
    await submitAndWait(page, details)
    await expect(details.courtIdError).toBeVisible()
    await expect(details.courtNameError).toBeVisible()
    await expect(details.descriptionError).toBeVisible()
    await expect(details.courtId).toHaveValue('A')

    // too long, and the longest name and description allowed
    await details.courtId.fill('ABCDEFG')
    await details.courtName.fill('N'.repeat(40))
    await details.description.fill('D'.repeat(3000))
    await submitAndWait(page, details)
    await expect(details.courtIdError).toBeVisible()
    await expect(details.courtNameError).toHaveCount(0)
    await expect(details.descriptionError).toHaveCount(0)

    // not only letters and numbers
    await details.courtId.fill('AB-1')
    await submitAndWait(page, details)
    await expect(details.courtIdError).toBeVisible()
    await expect(details.courtId).toHaveValue('AB-1')

    await enterDetails(page, { courtId: 'NEWCC', courtName: 'N'.repeat(40) })
    await AddCourtStepPage.verifyOnPage(page, 'courtType')
  })

  test('will reject a court id that is already in use before continuing', async ({ page }) => {
    const journeyId = await startJourney(page)
    await enterDetails(page, { courtId: existingCourt.courtId, courtName: 'Duplicate Court', description: 'Duplicate' })

    const details = await AddCourtStepPage.verifyOnPage(page, 'details')
    await expect(details.courtIdError).toContainText(`This court ID is already used by ${existingCourt.courtName}`)
    await expect(details.courtId).toHaveValue(existingCourt.courtId)
    await expect(details.courtName).toHaveValue('Duplicate Court')
    await expect(details.description).toHaveValue('Duplicate')
    await expectPath(page, journeyPath(journeyId, 'details'))

    await enterDetails(page, { courtId: 'NEWCC', courtName: 'Duplicate Court', description: 'Duplicate' })
    await AddCourtStepPage.verifyOnPage(page, 'courtType')
    expect(await createdCourts()).toEqual([])
  })

  const conflictingAgencies: LegacyAgencyUsage[] = [
    { agencyId: 'MDI', name: 'Moorland HMP', legacyType: 'PRISON' },
    { agencyId: 'PROB1', name: 'Sheffield probation office', legacyType: 'PROBATION_OFFICE' },
  ]
  conflictingAgencies.forEach(agency => {
    test(`will reject an ID used by a ${agency.legacyType} and show its name`, async ({ page }) => {
      await hmppsAgencyRegisterApi.stubAgencyIdUsed(agency)
      await startJourney(page)
      await enterDetails(page, { courtId: agency.agencyId, courtName: 'New Court' })

      const details = await AddCourtStepPage.verifyOnPage(page, 'details')
      const message = `This court ID is already used by ${agency.name}`
      await expect(details.courtIdError).toContainText(message)
      await expect(details.errorSummary).toContainText(message)
      await expect(details.courtId).toHaveValue(agency.agencyId)
      expect(await createdCourts()).toEqual([])
    })
  })

  test('will validate court type, accessible access, CJIT code and reference data selections', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)

    const courtType = await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await expect(courtType.courtTypeOptions).toHaveCount(11)
    await expect(courtType.courtType('UNK')).toHaveCount(1)
    await submitAndWait(page, courtType)
    await expect(courtType.errorSummary).toBeVisible()
    await expect(courtType.courtTypeError).toBeVisible()
    // a value that is not one of the options
    await courtType.courtType('MC').evaluate(input => input.setAttribute('value', 'XX'))
    await courtType.courtType('XX').check()
    await submitAndWait(page, courtType)
    await expect(courtType.courtTypeError).toBeVisible()
    await selectCourtType(page, 'CC')

    const access = await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')
    await expect(access.accessibleAccessOptions).toHaveCount(5)
    await expect(access.accessibleAccess('NONE')).toHaveCount(1)
    await expect(access.accessibleAccess('ACCESSIBLE')).toHaveCount(1)
    await expect(access.accessibleAccess('BY_ARRANGEMENT_ONLY')).toHaveCount(1)
    await expect(access.accessibleAccess('WHEELCHAIR_ACCESS')).toHaveCount(1)
    await expect(access.accessibleAccess('UNKNOWN')).toHaveCount(1)
    await submitAndWait(page, access)
    await expect(access.accessibleAccessError).toBeVisible()
    // a value that is not one of the options
    await access.accessibleAccess('NONE').evaluate(input => input.setAttribute('value', 'INVALID'))
    await access.accessibleAccess('INVALID').check()
    await submitAndWait(page, access)
    await expect(access.accessibleAccessError).toBeVisible()
    await selectAccessibleAccess(page, 'ACCESSIBLE')

    const cjit = await AddCourtStepPage.verifyOnPage(page, 'cjitCode')
    await cjit.cjitCode.fill('C00NW001')
    await submitAndWait(page, cjit)
    await expect(cjit.cjitCodeError).toBeVisible()
    await expect(cjit.cjitCode).toHaveValue('C00NW001')
    await enterCjitCode(page, 'C00NW00')

    // text that was not chosen from the suggestions
    const area = await AddCourtStepPage.verifyOnPage(page, 'area')
    await area.reference('area').input.pressSequentially('Not a real area')
    await submitAndWait(page, area)
    await expect(area.reference('area').error).toBeVisible()
    await expect(area.reference('area').input).toHaveValue('Not a real area')
    await selectReference(page, 'area', fullReferences.area)

    await selectReference(page, 'region')
    await selectReference(page, 'geographicalArea')

    // a suggestion that was chosen and then edited
    const localAuthority = await AddCourtStepPage.verifyOnPage(page, 'localAuthority')
    const { input, suggestion, error } = localAuthority.reference('localAuthority')
    await input.pressSequentially('Leeds')
    await suggestion('Leeds').click()
    await input.press('End')
    await input.pressSequentially(' edited')
    await submitAndWait(page, localAuthority)
    await expect(error).toBeVisible()
    await selectReference(page, 'localAuthority')
    await selectReference(page, 'payrollRegion')

    await (await AddCourtCheckAnswersPage.verifyOnPage(page)).createCourtButton.click()
    await CourtDetailsPage.verifyOnPage(page, 'New Crown Court')
    expect(await createdCourts()).toEqual([
      {
        courtId: 'NEWCC',
        courtName: 'New Crown Court',
        description: 'A brand new Crown Court',
        active: true,
        courtTypeCode: 'CC',
        accessibleAccess: 'ACCESSIBLE',
        cjitCode: 'C00NW00',
        areaCode: 'SY',
        addresses: [],
        phoneNumbers: [],
        emailAddresses: [],
      },
    ])
  })

  test('will retain the API rejection message on check answers and allow a retry', async ({ page }) => {
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await hmppsAgencyRegisterApi.stubCreateCourtError('Court could not be created')
    await checkAnswers.createCourtButton.click()

    await expect(page.locator('main')).toContainText('Court could not be created')
    await AddCourtCheckAnswersPage.verifyOnPage(page)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))
    await expect(checkAnswers.value('courtName')).toContainText('New Crown Court')

    await hmppsAgencyRegisterApi.stubCreateCourt(createdCourt('NEWCC', 'New Crown Court'))
    await checkAnswers.createCourtButton.click()
    await CourtDetailsPage.verifyOnPage(page, 'New Crown Court')
    await expect(page).toHaveURL(/\/court-register\/details\?id=NEWCC&action=CREATED/)
    expect(await createdCourts()).toEqual([fullPayload, fullPayload])
  })

  test('will ignore tampered fields that are not part of the journey', async ({ page }) => {
    await startJourney(page)
    await injectHidden(page, 'active', 'false')
    await injectHidden(page, 'inactiveDate', '2020-01-01')
    await injectHidden(page, 'addresses', 'tampered')
    await enterDetails(page, fullAnswers)

    await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await injectHidden(page, 'active', 'false')
    await injectHidden(page, 'courtTypeCode', 'XX')
    await selectCourtType(page, 'CC')
    await selectAccessibleAccess(page, 'ACCESSIBLE')
    await enterCjitCode(page, 'C00NW00')
    await selectReferences(page, fullReferences)

    const checkAnswers = await AddCourtCheckAnswersPage.verifyOnPage(page)
    await injectHidden(page, 'active', 'false')
    await injectHidden(page, 'courtId', 'HACKED')
    await checkAnswers.createCourtButton.click()
    await CourtDetailsPage.verifyOnPage(page, 'New Crown Court')
    expect(await createdCourts()).toEqual([fullPayload])
  })

  test('will keep parallel drafts with different journey ids independent', async ({ page }) => {
    await stubNewCourt('NEWMC', 'Second Draft Court')
    const firstJourneyId = await startJourney(page)
    await enterDetails(page, { courtId: 'NEWCC', courtName: 'First Draft Court', description: 'First draft' })
    await selectCourtType(page, 'CC')
    await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')

    const secondJourneyId = await startJourney(page)
    expect(secondJourneyId).not.toEqual(firstJourneyId)
    const emptyDetails = await AddCourtStepPage.verifyOnPage(page, 'details')
    await expect(emptyDetails.courtId).toHaveValue('')
    await expect(emptyDetails.courtName).toHaveValue('')
    await expect(emptyDetails.description).toHaveValue('')
    await enterDetails(page, { courtId: 'NEWMC', courtName: 'Second Draft Court' })
    await selectCourtType(page, 'MC')
    await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')

    await page.goto(journeyPath(firstJourneyId, 'details'))
    const firstDetails = await AddCourtStepPage.verifyOnPage(page, 'details')
    await expect(firstDetails.courtId).toHaveValue('NEWCC')
    await expect(firstDetails.courtName).toHaveValue('First Draft Court')
    await expect(firstDetails.description).toHaveValue('First draft')
    await page.goto(journeyPath(firstJourneyId, 'court-type'))
    await expect((await AddCourtStepPage.verifyOnPage(page, 'courtType')).courtType('CC')).toBeChecked()

    await page.goto(journeyPath(secondJourneyId, 'details'))
    const secondDetails = await AddCourtStepPage.verifyOnPage(page, 'details')
    await expect(secondDetails.courtId).toHaveValue('NEWMC')
    await expect(secondDetails.courtName).toHaveValue('Second Draft Court')
    await expect(secondDetails.description).toHaveValue('')
    await page.goto(journeyPath(secondJourneyId, 'court-type'))
    const secondCourtType = await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await expect(secondCourtType.courtType('MC')).toBeChecked()

    await secondCourtType.continueButton.click()
    await selectAccessibleAccess(page, 'NONE')
    await enterCjitCode(page)
    await selectReferences(page, {})
    await (await AddCourtCheckAnswersPage.verifyOnPage(page)).createCourtButton.click()
    await CourtDetailsPage.verifyOnPage(page, 'Second Draft Court')
    expect(await createdCourts()).toEqual([
      {
        courtId: 'NEWMC',
        courtName: 'Second Draft Court',
        active: true,
        courtTypeCode: 'MC',
        accessibleAccess: 'NONE',
        addresses: [],
        phoneNumbers: [],
        emailAddresses: [],
      },
    ])

    await page.goto(journeyPath(firstJourneyId, 'details'))
    await expect((await AddCourtStepPage.verifyOnPage(page, 'details')).courtName).toHaveValue('First Draft Court')
  })

  test('will cancel the journey, discard the draft and not create a court', async ({ page }) => {
    const firstJourneyId = await startJourney(page)
    const journeyId = await startJourney(page)
    expect(journeyId).not.toEqual(firstJourneyId)

    await enterDetails(page, fullAnswers)
    const courtType = await AddCourtStepPage.verifyOnPage(page, 'courtType')
    await expect(courtType.cancelLink).toHaveAttribute('href', journeyPath(journeyId, 'cancel'))
    await courtType.cancelLink.click()
    await AllCourtsPage.verifyOnPage(page)
    await expectPath(page, '/court-register')

    await page.goto(journeyPath(journeyId, 'court-type'))
    await AllCourtsPage.verifyOnPage(page)
    await expectPath(page, '/court-register')
    expect(await createdCourts()).toEqual([])
  })

  test('will redirect a missing journey to the register and skipped steps to the first incomplete step', async ({
    page,
  }) => {
    const expectSentToRegister = async (path: string) => {
      await page.goto(path)
      await AllCourtsPage.verifyOnPage(page)
      await expectPath(page, '/court-register')
    }
    const missingJourneyId = '00000000-0000-4000-8000-000000000000'
    await expectSentToRegister(journeyPath(missingJourneyId, 'details'))
    await expectSentToRegister(journeyPath(missingJourneyId, 'court-type'))
    await expectSentToRegister(journeyPath(missingJourneyId, 'check-answers'))

    const journeyId = await startJourney(page)
    await page.goto(journeyPath(journeyId, 'check-answers'))
    await AddCourtStepPage.verifyOnPage(page, 'details')
    await expectPath(page, journeyPath(journeyId, 'details'))

    await enterDetails(page, fullAnswers)
    await selectCourtType(page, 'CC')
    await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')
    await page.goto(journeyPath(journeyId, 'payroll-region'))
    await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')
    await expectPath(page, journeyPath(journeyId, 'accessible-access'))

    await page.goto(journeyPath(journeyId, 'check-answers'))
    await AddCourtStepPage.verifyOnPage(page, 'accessibleAccess')
    expect(await createdCourts()).toEqual([])
  })
})
