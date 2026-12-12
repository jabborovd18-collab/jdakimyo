// test/helpers/mocks/state.mjs
export const mockState = {
  session: null,
  prisma: {},
  sentTelegram: [],
  sentWebPush: [],
  sentXabar: [],
  blobPuts: [],
  blobDeletes: [],
  blobFail: false,
  telegramConfigured: true,
  dnsFail: false,
  dnsRecords: null,
}

export function resetMocks(overrides = {}) {
  mockState.session = overrides.session ?? null
  mockState.prisma = overrides.prisma ?? {}
  mockState.sentTelegram = []
  mockState.sentWebPush = []
  mockState.sentXabar = []
  mockState.blobPuts = []
  mockState.blobDeletes = []
  mockState.blobFail = overrides.blobFail ?? false
  mockState.telegramConfigured = overrides.telegramConfigured ?? true
  mockState.dnsFail = overrides.dnsFail ?? false
  mockState.dnsRecords = overrides.dnsRecords ?? null
}
