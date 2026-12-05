/* 质量数据云端读写封装 */
const { cloud } = require('./cloud')
const { createTableAccess } = require('./workbuddy-data-access')

const RECORD_COLUMNS = [
  'id', 'trace_code', 'sn', 'collected_at', 'station', 'device',
  'op_code', 'op_name', 'criterion', 'unit', 'lower_limit',
  'upper_limit', 'measured', 'operator', 'param_source', 'result'
]

const recordStore = createTableAccess(cloud, {
  table: 'qc_trace_records',
  columns: RECORD_COLUMNS,
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const row = {}
    const keys = ['trace_code', 'sn', 'collected_at', 'station', 'device', 'op_code',
      'op_name', 'criterion', 'unit', 'lower_limit', 'upper_limit', 'measured',
      'operator', 'param_source', 'result']
    keys.forEach((k) => { if (p[k] !== undefined && p[k] !== null) row[k] = p[k] })
    return row
  }
})

const wipStore = createTableAccess(cloud, {
  table: 'qc_wip',
  columns: ['id', 'sn', 'name', 'device', 'batch', 'current_op', 'status', 'operator'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const row = {}
    const keys = ['sn', 'name', 'device', 'batch', 'current_op', 'status', 'operator']
    keys.forEach((k) => { if (p[k] !== undefined && p[k] !== null) row[k] = p[k] })
    return row
  }
})

const logStore = createTableAccess(cloud, {
  table: 'qc_audit_logs',
  columns: ['id', 'logged_at', 'operator', 'role', 'action', 'target', 'before_value', 'after_value'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const row = {}
    const keys = ['logged_at', 'operator', 'role', 'action', 'target', 'before_value', 'after_value']
    keys.forEach((k) => { if (p[k] !== undefined && p[k] !== null) row[k] = p[k] })
    return row
  }
})

const alertStore = createTableAccess(cloud, {
  table: 'qc_alerts',
  columns: ['id', 'trace_code', 'status', 'handler', 'note'],
  orderBy: { column: 'id', ascending: false },
  toRow(p) {
    const row = {}
    const keys = ['trace_code', 'status', 'handler', 'note']
    keys.forEach((k) => { if (p[k] !== undefined && p[k] !== null) row[k] = p[k] })
    return row
  }
})

function pad(n, len) {
  let s = String(n)
  while (s.length < (len || 2)) s = '0' + s
  return s
}

function nowText() {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
    pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
}

function todayTag() {
  const d = new Date()
  return String(d.getFullYear()) + pad(d.getMonth() + 1) + pad(d.getDate())
}

function judge(lower, upper, measured) {
  const m = Number(measured)
  const lo = Number(lower)
  const hi = Number(upper)
  return {
    ok: m >= lo && m <= hi,
    dev: Number((m - lo).toFixed(4)),
    result: (m >= lo && m <= hi) ? '合格' : '超差'
  }
}

async function nextTraceCode(opCode, records) {
  const prefix = 'WS042A-' + opCode + '-'
  let max = 0
  records.forEach((r) => {
    const code = String(r.trace_code || '')
    if (code.indexOf(prefix) === 0) {
      const n = parseInt(code.slice(prefix.length), 10)
      if (!isNaN(n) && n > max) max = n
    }
  })
  return prefix + pad(max + 1, 3)
}

async function submitRecord(payload) {
  const listed = await recordStore.list()
  if (listed.error) return { data: null, error: listed.error }

  const traceCode = await nextTraceCode(payload.op_code, listed.data || [])
  const row = Object.assign({}, payload, { trace_code: traceCode, collected_at: nowText() })
  const created = await recordStore.create(row)
  if (created.error || !created.data) return { data: null, error: created.error || { message: '保存失败，请重试' } }

  // 工件主数据：同一 SN 只登记一次
  if (payload.sn) {
    const wips = await wipStore.list()
    const exists = (wips.data || []).some((w) => w.sn === payload.sn)
    if (!exists) {
      await wipStore.create({
        sn: payload.sn,
        name: payload.sn,
        device: payload.device,
        batch: todayTag(),
        current_op: payload.op_code,
        status: '在制',
        operator: payload.operator
      })
    }
  }

  // 操作日志
  await logStore.create({
    logged_at: row.collected_at,
    operator: payload.operator || '录入员',
    role: '录入员',
    action: '小程序录入追溯记录',
    target: traceCode,
    before_value: '',
    after_value: JSON.stringify({ criterion: payload.criterion, measured: payload.measured, result: payload.result })
  })

  // 超差记录同步生成大屏预警，进入待处理闭环
  if (payload.result === '超差') {
    await alertStore.create({
      trace_code: traceCode,
      status: '待处理',
      handler: '',
      note: String(payload.criterion || '') + ' 实测 ' + payload.measured + (payload.unit || '')
    })
  }

  return { data: created.data, error: null }
}

const photoStore = createTableAccess(cloud, {
  table: 'qc_photos',
  columns: ['id', 'created_at', 'op_code', 'op_name', 'note', 'photo_time', 'storage_path', 'image_url', 'sn', 'operator'],
  orderBy: { column: 'id', ascending: true },
  toRow(p) {
    const row = {}
    const keys = ['op_code', 'op_name', 'note', 'photo_time', 'storage_path', 'image_url', 'sn', 'operator']
    keys.forEach((k) => { if (p[k] !== undefined && p[k] !== null) row[k] = p[k] })
    return row
  }
})

async function savePhoto(payload) {
  const created = await photoStore.create(payload)
  return created
}

module.exports = {
  cloud,
  recordStore,
  wipStore,
  logStore,
  alertStore,
  photoStore,
  nowText,
  todayTag,
  judge,
  submitRecord,
  savePhoto
}
