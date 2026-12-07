// test/helpers/mocks/web-push.mjs
import { mockState } from './state.mjs'

export function setVapidDetails() {}

export async function sendNotification(sub, payload) {
  mockState.sentWebPush.push({ sub, payload })
  return { statusCode: 201 }
}

export default { setVapidDetails, sendNotification }
