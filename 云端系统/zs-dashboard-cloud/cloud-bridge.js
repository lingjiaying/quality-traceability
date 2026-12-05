/* ============================================================
   cloud-bridge.js —— 把原大屏的 QCStore 接到云端（WorkBuddy Cloud）
   小程序录入的数据写入 qc_trace_records，本文件负责拉取并刷新界面。
   原 data.js / cloud.js / app-extra.js / index.html 逻辑保持不变。
   ============================================================ */
(function () {
  'use strict'
  var S = window.QCStore
  var cfg = window.WORKBUDDY_PUBLIC_CONFIG || {}
  if (!S) return

  function nowText() {
    var d = new Date()
    function p(n) { return (n < 10 ? '0' : '') + n }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
      p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())
  }

  function badge(text, isError) {
    var ops = document.querySelector('.ops')
    if (!ops) return
    var el = document.getElementById('cloudBadge')
    if (!el) {
      el = document.createElement('span')
      el.id = 'cloudBadge'
      el.className = 'syncState'
      ops.appendChild(el)
    }
    el.textContent = text
    el.style.color = isError ? '#ff8f8f' : '#7fd0ff'
    el.title = isError ? '云端连接异常' : '数据来自云端，自动刷新'
  }

  var factory = window.WorkBuddyCloud && window.WorkBuddyCloud.createWorkBuddyCloud
  if (!factory || !cfg.endpoint || !cfg.publishableKey) {
    badge('云端组件未加载', true)
    return
  }
  var cloud = factory({
    endpoint: cfg.endpoint,
    oauthRelayBaseUrl: cfg.oauthRelayBaseUrl,
    publishableKey: cfg.publishableKey
  })

  function unwrap(res) {
    if (res && res.error) throw new Error(res.error.message || '云端请求失败')
    return (res && res.data) || []
  }
  function select(table) {
    return cloud.database.from(table).select('*').order('id', { ascending: true }).then(unwrap)
  }
  function selectPhotos() {
    return cloud.database.from('qc_photos').select('*').order('id', { ascending: false }).then(unwrap).catch(function () { return [] })
  }
  function insert(table, row) {
    return cloud.database.from(table).insert(row).select().then(function (res) {
      var rows = unwrap(res)
      return rows[0] || row
    })
  }

  function rowToRecord(r) {
    return {
      '追溯码': r.trace_code,
      '工件SN': r.sn || '',
      '采集时间': r.collected_at,
      '工位代号': r.station || '',
      '设备编号': r.device || '',
      '所属工序': r.op_code || '',
      '工序名称': r.op_name || '',
      '判据项': r.criterion,
      '单位': r.unit || '',
      '下限': Number(r.lower_limit),
      '上限': Number(r.upper_limit),
      '实测值': Number(r.measured),
      '操作人': r.operator || '',
      '参数来源': r.param_source || ''
    }
  }
  function recordToRow(r) {
    var row = {
      trace_code: r['追溯码'] || ('TR-' + Date.now()),
      sn: r['工件SN'] || '',
      collected_at: r['采集时间'] || nowText(),
      station: r['工位代号'] || 'WS-042-A',
      device: r['设备编号'] || 'THMDTK-1',
      op_code: r['所属工序'] || '',
      op_name: r['工序名称'] || '',
      criterion: r['判据项'] || '',
      unit: r['单位'] || '',
      lower_limit: Number(r['下限']),
      upper_limit: Number(r['上限']),
      measured: Number(r['实测值']),
      operator: r['操作人'] || S.user().name,
      param_source: r['参数来源'] || ''
    }
    var lo = Number(r['下限']), hi = Number(r['上限']), m = Number(r['实测值'])
    row.result = (m >= lo && m <= hi) ? '合格' : '超差'
    return row
  }

  /* ---------- 覆盖 QCStore 的数据接口 ---------- */
  S.CONFIG.mode = 'cloud'
  S.isCloud = function () { return true }
  S.init = function () { return Promise.resolve(true) }

  S.listRecords = function () { return select('qc_trace_records').then(function (rows) { return rows.map(rowToRecord) }) }
  S.listWip = function () {
    return select('qc_wip').then(function (rows) {
      return rows.map(function (w) {
        return { 'SN': w.sn, '工件名称': w.name || w.sn, '设备编号': w.device || '', '批次': w.batch || '',
          '当前工序': w.current_op || '', '状态': w.status || '在制', '录入人': w.operator || '' }
      })
    })
  }
  S.getLogs = function () {
    return select('qc_audit_logs').then(function (rows) {
      return rows.map(function (g) {
        return { '时间': g.logged_at || '', '操作人': g.operator || '', '角色': g.role || '',
          '动作': g.action || '', '对象': g.target || '', '改前': g.before_value || '', '改后': g.after_value || '' }
      })
    })
  }
  S.getAlertStates = function () {
    return select('qc_alerts').then(function (rows) {
      var m = {}
      rows.forEach(function (a) {
        m[a.trace_code] = { status: a.status || '待处理', handler: a.handler || '', note: a.note || '', at: a.created_at || '' }
      })
      return m
    })
  }
  S.setAlertState = function (code, state) {
    return select('qc_alerts').then(function (rows) {
      var found = null
      rows.forEach(function (a) { if (a.trace_code === code) found = a })
      var patch = { status: state.status, handler: state.handler || '', note: state.note || '' }
      if (found) {
        return cloud.database.from('qc_alerts').update(patch).eq('id', found.id).select().then(unwrap)
      }
      return insert('qc_alerts', Object.assign({ trace_code: code }, patch))
    })
  }

  S.addLog = function (action, target, before, after) {
    var u = S.user()
    insert('qc_audit_logs', {
      logged_at: nowText(), operator: u.name, role: u.role, action: action,
      target: target || '', before_value: before || '', after_value: after || ''
    }).catch(function () {})
    return true
  }

  S.addRecord = function (r) {
    return insert('qc_trace_records', recordToRow(r)).then(function (row) {
      S.addLog('新增追溯记录', row.trace_code, '', JSON.stringify({ '实测值': row.measured }))
      return rowToRecord(row)
    })
  }
  S.addWip = function (w) {
    return insert('qc_wip', {
      sn: w['SN'], name: w['工件名称'] || w['SN'], device: w['设备编号'] || '',
      batch: w['批次'] || '', current_op: w['当前工序'] || 'OP01', status: '在制', operator: S.user().name
    }).then(function () { S.addLog('新增工件主数据', w['SN'], '', w['工件名称'] || ''); return w })
  }
  S.updateWip = function (sn, patch) {
    var row = {}
    if (patch['当前工序'] !== undefined) row.current_op = patch['当前工序']
    if (patch['状态'] !== undefined) row.status = patch['状态']
    return cloud.database.from('qc_wip').update(row).eq('sn', sn).select().then(unwrap)
  }
  S.sync = function () {
    return Promise.all([
      select('qc_trace_records'), select('qc_wip'), select('qc_audit_logs')
    ]).then(function (res) {
      try {
        localStorage.setItem('qc_records', JSON.stringify(res[0].map(rowToRecord)))
        localStorage.setItem('qc_wip', JSON.stringify(res[1]))
        localStorage.setItem('qc_logs', JSON.stringify(res[2]))
      } catch (e) {}
      S.touchSync()
      badge('云端已同步 ' + nowText().slice(11), false)
      return { ok: true, mode: 'cloud' }
    }).catch(function (e) {
      badge('云端同步失败', true)
      throw e
    })
  }

  /* ---------- 把云端数据灌回原页面的静态数据源 ---------- */
  function currentView() {
    var main = document.getElementById('mainView')
    if (main && !main.classList.contains('hide')) return 'board'
    var trace = document.getElementById('traceView')
    if (trace && trace.classList.contains('show')) return 'trace'
    var list = ['stats', 'alert', 'wip', 'log', 'report']
    for (var i = 0; i < list.length; i++) {
      var el = document.getElementById(list[i] + 'View')
      if (el && el.classList.contains('show')) return list[i]
    }
    return 'board'
  }
  function refreshViews() {
    var v = currentView()
    try { if (typeof window.renderSteps === 'function') window.renderSteps() } catch (e) {}
    try { if (typeof window.renderTable === 'function') window.renderTable() } catch (e) {}
    try { if (typeof window.drawTrend === 'function') window.drawTrend() } catch (e) {}
    try { if (typeof window.renderImages === 'function') window.renderImages() } catch (e) {}
    try {
      if (v === 'trace' && typeof window.renderTrace === 'function') window.renderTrace()
      else if (v !== 'board' && typeof window.switchTab === 'function') window.switchTab(v)
    } catch (e) {}
  }

  var lastSignature = ''
  function applyPhotos(rows) {
    var D = window.APP_DATA
    if (!D) return
    D['图片表'] = (rows || []).map(function (p) {
      return {
        '所属工序': p.op_code || '',
        '路径': p.image_url || '',
        '说明': p.note || p.op_name || '过程记录',
        '时间': p.photo_time || ''
      }
    })
  }

  function applySnapshot(force) {
    return Promise.all([S.listRecords(), selectPhotos()]).then(function (res) {
      var records = res[0]
      var photos = res[1] || []
      var D = window.APP_DATA
      if (D) {
        D['追溯记录'] = records
        var latest = {}
        records.forEach(function (r) {
          var k = r['判据项']
          if (!latest[k] || String(r['采集时间']) > String(latest[k]['采集时间'])) latest[k] = r
        })
        ;(D['判据表'] || []).forEach(function (c) {
          var r = latest[c['判据项']]
          if (r) c['实测值'] = r['实测值']
        })
      }
      applyPhotos(photos)
      var last = records[records.length - 1]
      var sig = records.length + '|' + photos.length + '|' + (last ? last['追溯码'] + last['采集时间'] + last['实测值'] : '')
      if (force || sig !== lastSignature) {
        lastSignature = sig
        refreshViews()
      }
      badge('云端已同步 ' + nowText().slice(11), false)
    }).catch(function (e) {
      badge('云端连接失败', true)
    })
  }
  window.QCBridge = { applySnapshot: applySnapshot, refreshViews: refreshViews, cloud: cloud }

  function boot() {
    var sel = document.getElementById('modeSel')
    if (sel) { sel.value = 'cloud'; sel.disabled = true; sel.title = '已固定为云端模式' }
    applySnapshot(true)
    setInterval(function () { applySnapshot(false) }, 8000)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
