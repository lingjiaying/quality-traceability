/* ============================================================
   cloud.js —— 统一数据接入层（QCStore）
   ------------------------------------------------------------
   作用：把「看板 / 追溯 / 工件档案 / 统计分析 / 预警闭环 / 操作日志 /
        报告 / 导入导出」全部数据读写收敛到这一个接口后面。
   现在：CONFIG.mode = "local"  -> 数据存浏览器 localStorage（离线可用，
        小程序还没接好时先用它把整条业务跑通、验收界面与逻辑）。
   以后：小程序把采集数据传到云端后，把 CONFIG.mode 改成 "cloud"，
        并把 baseUrl / wxCloud 填好，页面所有功能自动改为读云端，
        其余代码一行都不用动。
   ============================================================ */
(function (global) {
  "use strict";

  var CONFIG = {
    mode: "local",                       // "local" 本地缓存 | "cloud" 云端
    baseUrl: "https://your-api.example.com",   // 云端 REST 基地址（cloud 模式填）
    endpoints: {                         // REST 路径约定（按你后端实际改）
      records: "/api/trace/records",     // GET 列表 / POST 新增 / PUT 修改
      wip:     "/api/wip",               // 工件主数据
      logs:    "/api/audit/logs",        // 操作日志
      alerts:  "/api/alerts"             // 预警闭环
    },
    wxCloud: { env: "your-env-id" },     // 微信云开发环境 ID（cloud 模式用）
    useWxCloud: false                    // true=用 wx.cloud.callFunction 而非 REST fetch
  };

  var LSK = {
    records: "qc_records",
    wip:     "qc_wip",
    logs:    "qc_logs",
    alerts:  "qc_alerts",
    role:    "qc_role",
    synced:  "qc_last_sync"
  };

  function readLS(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function writeLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function now() {
    var d = new Date();
    function p(n){return (n<10?"0":"")+n;}
    return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+" "+
           p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());
  }
  function clone(x){ return JSON.parse(JSON.stringify(x)); }

  /* ---------- 首次初始化：localStorage 无数据则用种子写入 ---------- */
  function seedIfEmpty() {
    var seed = global.APP_DATA || {};
    if (!localStorage.getItem(LSK.records)) writeLS(LSK.records, seed["追溯记录"] || []);
    if (!localStorage.getItem(LSK.wip))     writeLS(LSK.wip,     seed["工件主数据"] || []);
    if (!localStorage.getItem(LSK.logs))    writeLS(LSK.logs,    []);
    if (!localStorage.getItem(LSK.alerts))  writeLS(LSK.alerts,  {}); // {追溯码:{status,handler,note,at}}
    if (!localStorage.getItem(LSK.role))    writeLS(LSK.role,    seed["默认角色"] || "查看员");
  }

  /* ---------- 云端适配占位（接好小程序云端后填这两段） ---------- */
  function cloudRequest(method, path, body) {
    // REST 方式：替换本地读写为真实后端
    return fetch(CONFIG.baseUrl + path, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { return r.json(); });
  }
  function wxCall(name, data) {
    // 微信云开发方式：在小程序/网页云函数环境里调用
    if (!global.wx || !global.wx.cloud) { return Promise.reject(new Error("wx.cloud 不可用")); }
    return global.wx.cloud.callFunction({ name: name, data: data }).then(function (res) { return res.result; });
  }

  /* 通用读写：local 走 localStorage；cloud 走接口（这里给出骨架） */
  function pull(key) {
    if (CONFIG.mode === "local") { seedIfEmpty(); return Promise.resolve(readLS(key, [])); }
    // 云端：按 key 拉对应集合
    if (CONFIG.useWxCloud) return wxCall("pull", { key: key });
    return cloudRequest("GET", CONFIG.endpoints[
      key === LSK.records ? "records" : key === LSK.wip ? "wip" : key === LSK.logs ? "logs" : "alerts"
    ]);
  }

  /* ---------- 业务接口（全部返回 Promise，便于将来切云端不改调用方） ---------- */
  var QCStore = {
    CONFIG: CONFIG,

    isCloud: function () { return CONFIG.mode === "cloud"; },
    lastSync: function () { return readLS(LSK.synced, ""); },
    touchSync: function () { writeLS(LSK.synced, now()); },

    /* 记录 */
    listRecords: function () { return pull(LSK.records).then(clone); },
    addRecord: function (r) {
      var all = readLS(LSK.records, []);
      r = clone(r); r["_id"] = "REC" + Date.now();
      all.push(r); writeLS(LSK.records, all);
      QCStore.addLog("新增追溯记录", r["追溯码"], "", JSON.stringify({ "实测值": r["实测值"] }));
      return Promise.resolve(r);
    },
    updateRecord: function (id, patch) {
      var all = readLS(LSK.records, []); var before = null;
      for (var i = 0; i < all.length; i++) {
        if (all[i]["追溯码"] === id) { before = clone(all[i]); all[i] = Object.assign(all[i], patch); }
      }
      writeLS(LSK.records, all);
      QCStore.addLog("修改追溯记录", id, before ? JSON.stringify({ "实测值": before["实测值"] }) : "",
                                JSON.stringify(patch));
      return Promise.resolve(true);
    },

    /* 工件主数据 */
    listWip: function () { return pull(LSK.wip).then(clone); },
    addWip: function (w) {
      var all = readLS(LSK.wip, []); w = clone(w);
      all.push(w); writeLS(LSK.wip, all);
      QCStore.addLog("新增工件主数据", w["SN"], "", w["工件名称"] || "");
      return Promise.resolve(w);
    },
    updateWip: function (sn, patch) {
      var all = readLS(LSK.wip, []);
      for (var i = 0; i < all.length; i++) if (all[i]["SN"] === sn) all[i] = Object.assign(all[i], patch);
      writeLS(LSK.wip, all);
      QCStore.addLog("修改工件状态", sn, "", JSON.stringify(patch));
      return Promise.resolve(true);
    },

    /* 预警闭环状态：status = 待处理 / 返修中 / 复检合格 / 已放行 */
    getAlertStates: function () { return pull(LSK.alerts).then(function (x) { return x || {}; }); },
    setAlertState: function (code, state) {
      var m = readLS(LSK.alerts, {});
      var before = m[code] ? m[code].status : "待处理";
      m[code] = { status: state.status, handler: state.handler, note: state.note || "", at: now() };
      writeLS(LSK.alerts, m);
      QCStore.addLog("处理超差闭环", code, before, state.status + (state.note ? (" / " + state.note) : ""));
      return Promise.resolve(m[code]);
    },

    /* 操作日志 / 审计 */
    getLogs: function () { return pull(LSK.logs).then(clone); },
    addLog: function (action, target, before, after) {
      var logs = readLS(LSK.logs, []);
      logs.unshift({
        "时间": now(), "操作人": QCStore.user().name, "角色": QCStore.user().role,
        "动作": action, "对象": target || "", "改前": before || "", "改后": after || ""
      });
      if (logs.length > 1000) logs = logs.slice(0, 1000);
      writeLS(LSK.logs, logs);
      return true;
    },

    /* 角色与权限 */
    users: (global.APP_DATA && global.APP_DATA["角色表"]) || [
      { "角色": "录入员", canEdit: true, canAudit: false, canExport: true },
      { "角色": "审核员", canEdit: true, canAudit: true, canExport: true },
      { "角色": "查看员", canEdit: false, canAudit: false, canExport: true }
    ],
    user: function () {
      var role = readLS(LSK.role, "查看员");
      var def = QCStore.users.filter(function (u) { return u["角色"] === role; })[0] || QCStore.users[0];
      return { role: role, name: "演示用户-" + role,
               canEdit: def.canEdit, canAudit: def.canAudit, canExport: def.canExport };
    },
    setRole: function (role) {
      var before = QCStore.user().role;
      writeLS(LSK.role, role);
      QCStore.addLog("切换角色", "当前用户", before, role);
      return Promise.resolve(QCStore.user());
    },
    can: function (action) { var u = QCStore.user(); return !!u[action]; },

    /* 同步：local 直接返回成功并打时间戳；cloud 触发 cloudPull */
    sync: function () {
      if (CONFIG.mode === "local") { QCStore.touchSync(); return Promise.resolve({ ok: true, mode: "local" }); }
      return Promise.all([
        cloudRequest("GET", CONFIG.endpoints.records),
        cloudRequest("GET", CONFIG.endpoints.wip),
        cloudRequest("GET", CONFIG.endpoints.logs)
      ]).then(function (res) {
        writeLS(LSK.records, res[0] || []); writeLS(LSK.wip, res[1] || []); writeLS(LSK.logs, res[2] || []);
        QCStore.touchSync(); return { ok: true, mode: "cloud" };
      });
    }
  };

  QCStore.init = function () { seedIfEmpty(); return Promise.resolve(true); };

  global.QCStore = QCStore;
})(window);
