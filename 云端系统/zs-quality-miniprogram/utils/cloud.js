/* 云服务客户端：整个小程序只初始化一次 */
const { createMiniProgramWorkBuddyCloud } = require('./workbuddy-cloud-sdk')
const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics')

const cloud = createMiniProgramWorkBuddyCloud({
  endpoint: 'https://mp-api.app.workbuddy.host',
  publishableKey: 'wbpk_pE3J8sTFRQ8xKLxPwkAnT0_1HI4nfvcO9jwWT6DYJn6ShLnxUsJ2GGA',
  wx: createDiagnosticWx(wx),
})

module.exports = { cloud }
