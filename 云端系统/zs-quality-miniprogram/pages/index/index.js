const C = require('../../utils/criteria')
const settings = require('../../utils/settings')
const { judge, submitRecord, todayTag } = require('../../utils/store')

Page({
  data: {
    station: 'WS-042-A',
    device: 'THMDTK-1',
    systemName: '机电设备质量管控系统',
    stepNames: [],
    criterionNames: [],
    stepIndex: 0,
    criterionIndex: 0,
    current: { name: '', unit: '', lower: '', upper: '', source: '' },
    sn: '',
    measured: '',
    operator: '录入员',
    verdict: '',
    verdictText: '',
    deviation: '',
    submitting: false,
    errorMsg: ''
  },

  onLoad() {
    const s = settings.get()
    const steps = C.steps || []
    this.setData({
      systemName: s.systemName || '机电设备质量管控系统',
      station: s.station || 'WS-042-A',
      device: s.device || 'THMDTK-1',
      operator: s.operator || '录入员',
      stepNames: steps.map((x) => x.code + ' · ' + x.name),
      sn: 'SN-' + todayTag() + '-001'
    })
    this.syncCriterion()
  },

  currentList() {
    const step = (C.steps || [])[this.data.stepIndex]
    if (!step) return []
    return (C.criteria || []).filter((c) => c.op === step.code)
  },

  syncCriterion() {
    const list = this.currentList()
    this.setData({
      criterionNames: list.map((c) => c.name),
      criterionIndex: 0,
      current: list[0] || { name: '', unit: '', lower: '', upper: '', source: '' },
      measured: '',
      errorMsg: ''
    })
    this.evaluate()
  },

  onStepChange(e) {
    this.setData({ stepIndex: Number(e.detail.value) })
    this.syncCriterion()
  },

  onCriterionChange(e) {
    const idx = Number(e.detail.value)
    const list = this.currentList()
    this.setData({
      criterionIndex: idx,
      current: list[idx] || this.data.current,
      measured: '',
      errorMsg: ''
    })
    this.evaluate()
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    const patch = {}
    patch[field] = e.detail.value
    this.setData(patch)
    if (field === 'measured') this.evaluate()
  },

  evaluate() {
    const raw = this.data.measured
    const cur = this.data.current
    if (raw === '' || raw === null || isNaN(Number(raw)) || !cur.name) {
      this.setData({ verdict: '', verdictText: '', deviation: '' })
      return
    }
    const j = judge(cur.lower, cur.upper, raw)
    this.setData({
      verdict: j.ok ? 'ok' : 'ng',
      verdictText: j.ok ? '合格' : '超差',
      deviation: (j.dev > 0 ? '+' : '') + j.dev
    })
  },

  submit() {
    const cur = this.data.current
    const raw = this.data.measured
    if (!cur.name) {
      this.setData({ errorMsg: '请选择判据项' })
      return
    }
    if (raw === '' || isNaN(Number(raw))) {
      this.setData({ errorMsg: '请填写有效的实测值' })
      return
    }
    const step = (C.steps || [])[this.data.stepIndex]
    const j = judge(cur.lower, cur.upper, raw)
    const payload = {
      sn: (this.data.sn || '').trim(),
      station: this.data.station,
      device: this.data.device,
      op_code: step.code,
      op_name: step.name,
      criterion: cur.name,
      unit: cur.unit || '',
      lower_limit: Number(cur.lower),
      upper_limit: Number(cur.upper),
      measured: Number(raw),
      operator: (this.data.operator || '').trim() || '录入员',
      param_source: cur.source || '',
      result: j.result
    }
    this.setData({ submitting: true, errorMsg: '' })
    const self = this
    submitRecord(payload).then((res) => {
      self.setData({ submitting: false })
      if (res.error || !res.data) {
        var e = res.error || {}
        var rawMsg = e.message || e.code || '同步失败，请重试'
        var brief = String(rawMsg)
        if (brief.length > 14) brief = brief.slice(0, 14) + '…'
        self.setData({ errorMsg: '[' + (e.code || 'ERROR') + '] ' + rawMsg })
        wx.showToast({ title: brief, icon: 'none', duration: 5000 })
        return
      }
      const query = [
        'status=' + (j.ok ? 'ok' : 'ng'),
        'code=' + encodeURIComponent(res.data.trace_code),
        'criterion=' + encodeURIComponent(cur.name),
        'measured=' + encodeURIComponent(String(raw)),
        'unit=' + encodeURIComponent(cur.unit || ''),
        'range=' + encodeURIComponent(cur.lower + ' ~ ' + cur.upper),
        'dev=' + encodeURIComponent(String(j.dev)),
        'sn=' + encodeURIComponent(payload.sn || '—'),
        'op=' + encodeURIComponent(step.code)
      ].join('&')
      wx.redirectTo({ url: '/pages/result/result?' + query })
    }).catch((err) => {
      var msg = (err && err.message) || '同步失败，请重试'
      self.setData({ submitting: false, errorMsg: '[CATCH] ' + msg })
      wx.showToast({ title: String(msg).slice(0, 14), icon: 'none', duration: 5000 })
    })
  }
})
