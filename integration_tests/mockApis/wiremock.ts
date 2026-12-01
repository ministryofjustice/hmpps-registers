import superagent, { SuperAgentRequest, Response } from 'superagent'

const url = `${process.env.WIREMOCK_URL || 'http://localhost:9091'}/__admin`

const stubFor = (mapping: Record<string, unknown>): SuperAgentRequest =>
  superagent.post(`${url}/mappings`).send(mapping)

const getRequests = (): SuperAgentRequest => superagent.get(`${url}/requests`)

const getMatchingRequests = (body: Record<string, unknown>): SuperAgentRequest =>
  superagent.post(`${url}/requests/find`).send(body)

type LoggedRequest = { loggedDate: number; body: string }

/** The requests WireMock received with this method and URL, oldest first */
const findRequests = async (method: string, requestUrl: string): Promise<LoggedRequest[]> => {
  const { body } = await getMatchingRequests({ method, url: requestUrl })
  return (body.requests as LoggedRequest[]).sort((a, b) => a.loggedDate - b.loggedDate)
}

/** The JSON bodies of the requests WireMock received with this method and URL, oldest first */
const findRequestBodies = async (method: string, requestUrl: string): Promise<Array<Record<string, unknown>>> =>
  (await findRequests(method, requestUrl)).map(request => JSON.parse(request.body))

const resetScenarios = (): SuperAgentRequest => superagent.post(`${url}/scenarios/reset`)

const resetStubs = (): Promise<Array<Response>> =>
  Promise.all([superagent.delete(`${url}/mappings`), superagent.delete(`${url}/requests`)])

export { stubFor, getRequests, getMatchingRequests, findRequests, findRequestBodies, resetStubs, resetScenarios }
