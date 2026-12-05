/* ============================================================
   app-extra.js —— 新增模块（统计分析 / 预警闭环 / 工件档案 /
   操作日志 / 报告中心 / 导入 / 角色权限 / 云端同步）
   依赖：cloud.js（QCStore）。本文件不动原看板的任何代码。
   ============================================================ */
(function () {
  "use strict";
  var S = window.QCStore;
  function compute(r){ var lo=+r["下限"],hi=+r["上限"],m=+r["实测值"];
    return { dev:+(m-lo).toFixed(4), ok:(m>=lo&&m<=hi) }; }
  function $(id){return document.getElementById(id);}
  function esc(s){return (""+(s==null?"":s)).replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c];});}
  function badge(ok){return '<span class="badge '+(ok?"ok":"ng")+'">'+(ok?"✓ 合格":"✕ 超差")+"</span>";}

  var CACHE={records:[],wip:[]};
  function refresh(){ return Promise.all([S.listRecords(),S.listWip()]).then(function(rs){CACHE.records=rs[0];CACHE.wip=rs[1];}); }

  /* ---------- 统一视图切换 ---------- */
  var VIEWS=["board","trace","stats","alert","wip","log","report"];
  function btnId(v){return "btn"+v.charAt(0).toUpperCase()+v.slice(1);}
  function viewEl(v){return $(v==="board"?"mainView":v==="trace"?"traceView":v+"View");}
  window.switchTab=function(v){
    VIEWS.forEach(function(x){
      var el=viewEl(x); if(!el)return;
      if(x==="board"){el.classList.toggle("hide", x!==v);}
      else if(x==="trace"){el.classList.toggle("show", x===v);}
      else {el.classList.toggle("show", x===v);}
      var b=$(btnId(x)); if(b)b.classList.toggle("active", x===v);
    });
    if(v==="trace"&&window.initTrace){window.initTrace();}
    if(v==="stats")renderStats();
    if(v==="alert")renderAlerts();
    if(v==="wip")renderWip();
    if(v==="log")renderLogs();
    if(v==="report")renderReportPicker();
  };

  /* ---------- 角色控制 ---------- */
  function applyRole(){
    var u=S.user();
    document.querySelectorAll("[data-perm=canEdit]").forEach(function(el){el.style.display=u.canEdit?"":"none";});
    document.querySelectorAll("[data-perm=canAudit]").forEach(function(el){el.style.display=u.canAudit?"":"none";});
    document.querySelectorAll("[data-perm=canExport]").forEach(function(el){el.style.display=u.canExport?"":"none";});
    var sel=$("roleSel"); if(sel)sel.value=u.role;
    var rm={"录入员":"录","审核员":"审","查看员":"查"};
    var rt=$("roleTag"); if(rt)rt.textContent=rm[u.role]||(u.role||"").charAt(0);
  }
  window.onRoleChange=function(){ S.setRole($("roleSel").value).then(function(){applyRole();
    var cur=curView(); if(cur!=="board"&&cur!=="trace")window.switchTab(cur);}); };
  function curView(){ var v="board"; VIEWS.forEach(function(x){var el=viewEl(x);
    if(el&&el.classList.contains("show"))v=x; if(el&&x==="board"&&!el.classList.contains("hide"))v=x;}); return v; }

  /* ---------- 顶部：同步 + 导入 ---------- */
  function paintSync(){ $("syncState").textContent = S.isCloud()?("云端模式 · 上次同步 "+(S.lastSync()||"—")):"本地模式 · 上次同步 "+(S.lastSync()||"—"); }
  window.doSync=function(){ $("syncState").textContent="同步中…"; S.sync().then(function(){paintSync(); toast(S.isCloud()?"已从云端拉取最新数据":"本地数据已确认（当前为本地模式）");}); };
  window.importCSV=function(){ $("importFile").click(); };
  window.onImportFile=function(ev){
    var f=ev.target.files[0]; if(!f)return; var rd=new FileReader();
    rd.onload=function(){
      var lines=rd.result.replace(/\r/g,"").split("\n").filter(function(l){return l.trim();});
      if(lines.length<2){toast("CSV为空或缺少表头");return;}
      var head=lines[0].split(",").map(function(s){return s.trim();});
      var idx={}; head.forEach(function(h,i){idx[h]=i;});
      var n=0;
      for(var i=1;i<lines.length;i++){
        var c=lines[i].split(","); if(c.length<5)continue;
        var r={};
        ["追溯码","工件SN","采集时间","工位代号","设备编号","所属工序","工序名称","判据项","单位","上限","下限","实测值","操作人","参数来源"].forEach(function(k){
          if(idx[k]!==undefined)r[k]=c[idx[k]].trim();
        });
        if(!r["追溯码"])r["追溯码"]="TR-IMP"+Date.now()+i;
        if(!r["采集时间"])r["采集时间"]=new Date().toISOString().slice(0,19).replace("T"," ");
        S.addRecord(r); n++;
      }
      refresh().then(function(){ var v=curView(); if(v==="trace"&&window.renderTrace)window.renderTrace(); else if(VIEWS.indexOf(v)>=0)window.switchTab(v);
        toast("已导入 "+n+" 条追溯记录（可在「质量追溯」查看）"); });
      ev.target.value="";
    };
    rd.readAsText(f,"UTF-8");
  };
  window.exportTemplate=function(){
    var head=["追溯码","工件SN","采集时间","工位代号","设备编号","所属工序","工序名称","判据项","单位","上限","下限","实测值","操作人","参数来源"];
    var sample=head.join(",")+"\r\nTR-1001,SN-2026-0001,2026-11-30 16:00:00,WS-042-A,EQ-001,OP05,轴承游隙调整,齿轮啮合侧隙,mm,0.12,0.08,0.11,张伟,数显量仪";
    downloadBlob("\ufeff"+sample,"追溯导入模板.csv","text/csv;charset=utf-8");
  };
  function downloadBlob(txt,name,type){var b=new Blob([txt],{type:type});var a=document.createElement("a");
    a.href=URL.createObjectURL(b);a.download=name;a.click();}

  /* ---------- 1) 统计分析 ---------- */
  function renderStats(){
    refresh().then(function(){
      var recs=CACHE.records, ok=recs.filter(function(r){return compute(r).ok;}).length;
      var ng=recs.length-ok;
      $("sTotal").textContent=recs.length;
      $("sRate").textContent=(recs.length?(ok/recs.length*100).toFixed(1):"0")+"%";
      $("sNg").textContent=ng;
      $("sWip").textContent=CACHE.wip.length;
      // 工序合格率
      var byOp={},opOrder=[];
      recs.forEach(function(r){var k=r["所属工序"]+" "+(r["工序名称"]||"");
        if(!byOp[k]){byOp[k]={ok:0,n:0};opOrder.push(k);} byOp[k].n++; if(compute(r).ok)byOp[k].ok++;});
      drawBars($("opRate"), opOrder.map(function(k){return {label:k,val:byOp[k].ok/byOp[k].n*100};}));
      // 超差TOP判据项
      var ngMap={}; recs.forEach(function(r){if(!compute(r).ok){ngMap[r["判据项"]]=(ngMap[r["判据项"]]||0)+1;}});
      var arr=Object.keys(ngMap).map(function(k){return {label:k,val:ngMap[k]};}).sort(function(a,b){return b.val-a.val;});
      var ul=$("ngTop"); ul.innerHTML="";
      if(arr.length===0)ul.innerHTML='<div class="t-empty">暂无超差项</div>';
      arr.forEach(function(it){var li=document.createElement("div");li.className="ng-item";
        li.innerHTML='<span>'+esc(it.label)+'</span><b class="num" style="color:#ff7a7a">'+it.val+' 次</b>';ul.appendChild(li);});
      // SPC 控制图：按判据项选择
      var items={}; recs.forEach(function(r){items[r["判据项"]]=1;});
      var sel=$("spcSel"); var cur=sel.value; sel.innerHTML="";
      Object.keys(items).forEach(function(k){var o=document.createElement("option");o.value=k;o.textContent=k;sel.appendChild(o);});
      if(cur&&items[cur])sel.value=cur;
      drawSPC();
    });
  }
  window.renderSPC=drawSPC;
  function drawSPC(){
    var name=$("spcSel").value; var cv=$("spcCv"); var recs=CACHE.records.filter(function(r){return r["判据项"]===name;});
    var dpr=window.devicePixelRatio||1; cv.width=cv.clientWidth*dpr; cv.height=190*dpr; cv.style.height="190px";
    var x=cv.getContext("2d"); x.setTransform(1,0,0,1,0,0); x.scale(dpr,dpr); var W=cv.clientWidth,H=190;
    x.clearRect(0,0,W,H);
    if(recs.length===0){x.fillStyle="#5b8db8";x.font="12px Microsoft YaHei";x.fillText("该判据项暂无采集数据",10,30);return;}
    var hi=+recs[0]["上限"],lo=+recs[0]["下限"],vs=recs.map(function(r){return +r["实测值"];});
    var vmin=Math.min(lo,Math.min.apply(0,vs)),vmax=Math.max(hi,Math.max.apply(0,vs));
    var pad=(vmax-vmin)*0.18||1; vmin-=pad; vmax+=pad;
    var padL=46,padR=12,padT=14,padB=26;
    function X(i){return padL+(W-padL-padR)*(recs.length===1?0.5:i/(recs.length-1));}
    function Y(v){return padT+(H-padT-padB)*(1-(v-vmin)/(vmax-vmin));}
    // 控制线（标准上下限）
    x.setLineDash([5,4]); x.strokeStyle="#46e0a8"; x.beginPath();x.moveTo(padL,Y(hi));x.lineTo(W-padR,Y(hi));x.stroke();
    x.strokeStyle="#ff7a7a"; x.beginPath();x.moveTo(padL,Y(lo));x.lineTo(W-padR,Y(lo));x.stroke(); x.setLineDash([]);
    x.fillStyle="#6fa3cf";x.font="10px Consolas";x.fillText("上限"+hi,2,Y(hi)-3);x.fillText("下限"+lo,2,Y(lo)+11);
    // 折线+点
    x.strokeStyle="#7fd0ff";x.lineWidth=2;x.beginPath();
    vs.forEach(function(v,i){var px=X(i),py=Y(v); i?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
    vs.forEach(function(v,i){var px=X(i),py=Y(v);x.fillStyle=(v>=lo&&v<=hi)?"#46e0a8":"#ff6b6b";
      x.beginPath();x.arc(px,py,5,0,7);x.fill();});
  }
  function drawBars(cv,data){
    var dpr=window.devicePixelRatio||1; var H=180; cv.width=cv.clientWidth*dpr; cv.height=H*dpr; cv.style.height=H+"px";
    var x=cv.getContext("2d"); x.setTransform(1,0,0,1,0,0); x.scale(dpr,dpr); var W=cv.clientWidth; x.clearRect(0,0,W,H);
    if(data.length===0){x.fillStyle="#5b8db8";x.font="12px Microsoft YaHei";x.fillText("暂无数据",10,30);return;}
    var padL=30,padT=14,padB=42,bw=Math.min(46,(W-padL)/data.length*0.6),gap=(W-padL)/data.length;
    x.strokeStyle="rgba(56,120,190,.2)";x.fillStyle="#6fa3cf";x.font="10px Consolas";
    [0,50,100].forEach(function(g){var y=padT+(H-padT-padB)*(1-g/100);
      x.beginPath();x.moveTo(padL,y);x.lineTo(W,y);x.stroke();x.fillText(g+"%",2,y+3);});
    data.forEach(function(d,i){var h=(H-padT-padB)*d.val/100;var px=padL+gap*i+gap/2-bw/2;var py=H-padB-h;
      var grad=x.createLinearGradient(0,py,0,H-padB);
      if(d.val>=99.5){grad.addColorStop(0,"#46e0a8");grad.addColorStop(1,"#1f7a5a");}
      else{grad.addColorStop(0,"#ffb454");grad.addColorStop(1,"#a86a1e");}
      x.fillStyle=grad;x.fillRect(px,py,bw,h);
      x.fillStyle="#9fc8f0";x.font="10px Microsoft YaHei";x.save();x.translate(px+bw/2,H-padB+8);x.rotate(Math.PI/6);
      x.textAlign="left";x.fillText(d.label,0,0);x.restore();});
  }

  /* ---------- 2) 预警闭环 ---------- */
  var ALERT_FLOW=["待处理","返修中","复检合格","已放行"];
  function renderAlerts(){
    refresh().then(function(){ Promise.all([S.getAlertStates()]).then(function(rs){
      var states=rs[0]||{};
      var ngRecs=CACHE.records.filter(function(r){return !compute(r).ok;});
      var cnt={"待处理":0,"返修中":0,"复检合格":0,"已放行":0};
      ngRecs.forEach(function(r){var st=states[r["追溯码"]];cnt[st?st.status:"待处理"]++;});
      $("aWait").textContent=cnt["待处理"];$("aFix").textContent=cnt["返修中"];
      $("aReok").textContent=cnt["复检合格"];$("aPass").textContent=cnt["已放行"];
      var tb=$("alertBody"); tb.innerHTML="";
      if(ngRecs.length===0){tb.innerHTML='<tr><td colspan="9" class="t-empty">当前没有超差记录 🎉</td></tr>';return;}
      ngRecs.forEach(function(r){
        var c=compute(r), st=states[r["追溯码"]]||{status:"待处理"};
        var tr=document.createElement("tr");
        tr.innerHTML='<td class="code">'+esc(r["追溯码"])+'</td>'+
          '<td class="num" style="color:#8fb8dd">'+esc(r["采集时间"])+'</td>'+
          '<td class="num">'+esc(r["工件SN"]||"—")+'</td>'+
          '<td>'+esc(r["工序名称"]||r["所属工序"])+'</td>'+
          '<td style="text-align:left;color:#cfe3f7">'+esc(r["判据项"])+'</td>'+
          '<td class="num">['+r["下限"]+', '+r["上限"]+']</td>'+
          '<td class="num" style="color:#ff7a7a">'+r["实测值"]+'</td>'+
          '<td>'+alertPill(st.status)+'</td>'+
          '<td><button class="fbtn" data-perm="canAudit" onclick="handleAlert(\''+esc(r["追溯码"])+'\')">处理</button></td>';
        tb.appendChild(tr);
      });
      applyRole();
    });});
  }
  function alertPill(s){var m={"待处理":"p-wait","返修中":"p-fix","复检合格":"p-ok","已放行":"p-pass"};
    return '<span class="pill '+(m[s]||"p-wait")+'">'+s+'</span>';}
  window.handleAlert=function(code){
    var states={}; S.getAlertStates().then(function(m){
      var cur=(m[code]&&m[code].status)||"待处理";
      openModal("处理超差 · "+code,
        '<div class="mrow"><label>处理结果</label><select id="mStatus">'+
        ALERT_FLOW.map(function(s){return '<option'+(s===cur?" selected":"")+'>'+s+'</option>';}).join("")+
        '</select></div>'+
        '<div class="mrow"><label>处理人</label><input id="mHandler" placeholder="姓名" value="'+esc(S.user().name)+'"></div>'+
        '<div class="mrow"><label>处置说明</label><textarea id="mNote" placeholder="返修/复检/让步放行说明"></textarea></div>',
        function(){ S.setAlertState(code,{status:$("mStatus").value,handler:$("mHandler").value,note:$("mNote").value})
          .then(function(){closeModal();renderAlerts();toast("已更新闭环状态");}); });
    });
  };

  /* ---------- 3) 工件档案 / 全链路追溯 ---------- */
  function renderWip(){
    refresh().then(function(){
      var tb=$("wipBody"); tb.innerHTML="";
      if(CACHE.wip.length===0){tb.innerHTML='<tr><td colspan="8" class="t-empty">暂无工件主数据</td></tr>';return;}
      CACHE.wip.forEach(function(w){
        var tr=document.createElement("tr");
        tr.innerHTML='<td class="code">'+esc(w["SN"])+'</td>'+
          '<td style="text-align:left;color:#cfe3f7">'+esc(w["工件名称"])+'</td>'+
          '<td class="num">'+esc(w["设备编号"])+'</td><td class="num">'+esc(w["批次"])+'</td>'+
          '<td>'+esc(w["当前工序"])+'</td>'+
          '<td>'+wipPill(w["状态"])+'</td><td>'+esc(w["录入人"]||"—")+'</td>'+
          '<td><button class="fbtn" onclick="viewChain(\''+esc(w["SN"])+'\')">查看全链路</button> '+
          '<button class="fbtn" data-perm="canAudit" onclick="advanceWip(\''+esc(w["SN"])+'\')">推进工序</button></td>';
        tb.appendChild(tr);
      });
      applyRole();
    });
  }
  function wipPill(s){var m={"在制":"p-wait","待复检":"p-fix","返修中":"p-fix","已入库":"p-pass"};
    return '<span class="pill '+(m[s]||"p-wait")+'">'+esc(s)+'</span>';}
  window.viewChain=function(sn){
    var recs=CACHE.records.filter(function(r){return r["工件SN"]===sn;})
      .sort(function(a,b){return (a["采集时间"]||"").localeCompare(b["采集时间"]||"");});
    var w=CACHE.wip.filter(function(x){return x["SN"]===sn;})[0]||{};
    var ok=recs.filter(function(r){return compute(r).ok;}).length;
    var html='<div class="chain-hd">'+esc(sn)+' · '+esc(w["工件名称"]||"")+' · 全链路共 '+recs.length+' 条记录，合格 '+ok+' 条</div>'+
      '<table class="chain-tb"><thead><tr><th>工序</th><th>判据项</th><th>标准区间</th><th>实测值</th><th>结果</th><th>采集时间</th></tr></thead><tbody>';
    recs.forEach(function(r){var c=compute(r);
      html+='<tr'+(c.ok?"":' class="row-ng"')+'><td>'+esc(r["工序名称"]||r["所属工序"])+'</td>'+
        '<td style="text-align:left">'+esc(r["判据项"])+'</td><td class="num">['+r["下限"]+', '+r["上限"]+']</td>'+
        '<td class="num">'+r["实测值"]+'</td><td>'+badge(c.ok)+'</td>'+
        '<td class="num" style="color:#8fb8dd">'+esc(r["采集时间"])+'</td></tr>';});
    if(recs.length===0)html+='<tr><td colspan="6" class="t-empty">该工件暂无采集记录</td></tr>';
    html+='</tbody></table>';
    openModal("工件全链路追溯",html,null,true);
  };
  window.advanceWip=function(sn){
    var w=CACHE.wip.filter(function(x){return x["SN"]===sn;})[0];
    var ops=(window.APP_DATA["工序表"]||[]).map(function(s){return s["编号"];});
    var i=ops.indexOf(w&&w["当前工序"]); var next=ops[Math.min(i+1,ops.length-1)];
    var states=["在制","待复检","返修中","已入库"];
    openModal("推进工序 · "+sn,
      '<div class="mrow"><label>当前到下一工序</label><input id="mOp" value="'+esc(w?w["当前工序"]:"")+'" list="opList"></div>'+
      '<datalist id="opList">'+ops.map(function(o){return '<option value="'+o+'">';}).join("")+'</datalist>'+
      '<div class="mrow"><label>状态</label><select id="mState">'+states.map(function(s){
        return '<option'+((w&&w["状态"]===s)?" selected":"")+'>'+s+'</option>';}).join("")+'</select></div>',
      function(){ S.updateWip(sn,{"当前工序":$("mOp").value,"状态":$("mState").value})
        .then(function(){closeModal();renderWip();toast("工件状态已更新");}); });
  };
  window.addWip=function(){
    openModal("新增工件主数据",
      '<div class="mrow"><label>SN(唯一追溯码)</label><input id="wSN" placeholder="SN-2026-0003"></div>'+
      '<div class="mrow"><label>工件名称</label><input id="wName"></div>'+
      '<div class="mrow"><label>设备编号</label><input id="wDev"></div>'+
      '<div class="mrow"><label>批次</label><input id="wBatch"></div>'+
      '<div class="mrow"><label>当前工序</label><input id="wOp" value="OP01"></div>',
      function(){ var w={"SN":$("wSN").value.trim(),"工件名称":$("wName").value.trim(),
        "设备编号":$("wDev").value.trim(),"批次":$("wBatch").value.trim(),
        "当前工序":$("wOp").value.trim()||"OP01","状态":"在制","录入人":S.user().name};
        if(!w["SN"]){toast("SN不能为空");return;}
        S.addWip(w).then(function(){closeModal();refresh().then(renderWip);toast("已新增工件");}); });
  };

  /* ---------- 4) 操作日志 ---------- */
  function renderLogs(){
    S.getLogs().then(function(logs){
      var tb=$("logBody"); tb.innerHTML="";
      if(logs.length===0){tb.innerHTML='<tr><td colspan="6" class="t-empty">暂无操作日志（你在系统里的录入/审核/导入都会自动记录在这里）</td></tr>';return;}
      logs.forEach(function(g){var tr=document.createElement("tr");
        tr.innerHTML='<td class="num" style="color:#8fb8dd">'+esc(g["时间"])+'</td>'+
          '<td>'+esc(g["操作人"])+'</td><td>'+esc(g["角色"])+'</td>'+
          '<td style="text-align:left;color:#cfe3f7">'+esc(g["动作"])+'</td>'+
          '<td class="code">'+esc(g["对象"])+'</td>'+
          '<td style="text-align:left;font-size:12px;color:#8fb8dd">改前：'+esc(g["改前"]||"—")+' → 改后：'+esc(g["改后"]||"—")+'</td>';
        tb.appendChild(tr);});
    });
  }

  /* ---------- 5) 报告中心 ---------- */
  function renderReportPicker(){
    var sel=$("rpSel"); var cur=sel.value; sel.innerHTML="";
    CACHE.wip.forEach(function(w){var o=document.createElement("option");o.value=w["SN"];
      o.textContent=w["SN"]+" · "+w["工件名称"];sel.appendChild(o);});
    if(cur)sel.value=cur;
    if(CACHE.wip.length===0)$("reportArea").innerHTML='<div class="t-empty">暂无工件，请先到「工件档案」新增</div>';
  }
  window.genReport=function(){
    var sn=$("rpSel").value; if(!sn){toast("请先选择工件");return;}
    var w=CACHE.wip.filter(function(x){return x["SN"]===sn;})[0]||{};
    var recs=CACHE.records.filter(function(r){return r["工件SN"]===sn;})
      .sort(function(a,b){return (a["采集时间"]||"").localeCompare(b["采集时间"]||"");});
    var ok=recs.filter(function(r){return compute(r).ok;}).length, ng=recs.length-ok;
    var verdict= ng===0?"<b style='color:#46e0a8'>合格 · 可入库</b>":"<b style='color:#ff7a7a'>存在 "+ng+" 项超差 · 需评审</b>";
    var rows=""; recs.forEach(function(r){var c=compute(r);
      rows+='<tr'+(c.ok?"":' style="background:rgba(230,70,70,.10)"')+'><td>'+esc(r["工序名称"]||r["所属工序"])+'</td>'+
        '<td>'+esc(r["判据项"])+'</td><td>'+esc(r["单位"]||"")+'</td><td>'+r["下限"]+'</td><td>'+r["上限"]+'</td>'+
        '<td>'+r["实测值"]+'</td><td>'+(c.ok?"合格":"超差")+'</td><td>'+esc(r["操作人"]||"")+'</td><td>'+esc(r["采集时间"])+'</td></tr>';});
    var html='<div class="rp"><h1>装调质量检验报告</h1>'+
      '<div class="rp-meta"><span>工件SN：'+esc(sn)+'</span><span>工件名称：'+esc(w["工件名称"]||"")+'</span>'+
      '<span>设备：'+esc(w["设备编号"]||"")+'</span><span>批次：'+esc(w["批次"]||"")+'</span>'+
      '<span>判据版本：'+esc(window.APP_DATA.meta["判据版本"])+'</span><span>工位：'+esc(window.APP_DATA.meta["工位代号"])+'</span></div>'+
      '<div class="rp-sum">检测项合计：<b>'+recs.length+'</b> 合格：<b style="color:#1f9e73">'+ok+'</b> 超差：<b style="color:#c33">'+ng+'</b> 判定：'+verdict+'</div>'+
      '<table class="rp-tb"><thead><tr><th>工序</th><th>判据项</th><th>单位</th><th>下限</th><th>上限</th><th>实测值</th><th>结果</th><th>操作人</th><th>采集时间</th></tr></thead><tbody>'+
      (rows||'<tr><td colspan="9">无记录</td></tr>')+'</tbody></table>'+
      '<div class="rp-sign">检验员签字：___________　审核员签字：___________　日期：___________</div></div>';
    $("reportArea").innerHTML=html;
    $("printWrap").innerHTML=html;
  };
  window.printReport=function(){ if(!$("printWrap").innerHTML){toast("请先生成报告");return;} window.print(); };
  window.exportReportCSV=function(){
    var sn=$("rpSel").value; if(!sn){toast("请先选择工件");return;}
    var recs=CACHE.records.filter(function(r){return r["工件SN"]===sn;});
    var head=["工序","判据项","单位","下限","上限","实测值","结果","操作人","采集时间"],lines=[head.join(",")];
    recs.forEach(function(r){var c=compute(r);lines.push([r["工序名称"]||r["所属工序"],r["判据项"],r["单位"]||"",
      r["下限"],r["上限"],r["实测值"],(c.ok?"合格":"超差"),r["操作人"]||"",r["采集时间"]].join(","));});
    downloadBlob("\ufeff"+lines.join("\r\n"),"质检报告_"+sn+".csv","text/csv;charset=utf-8");
  };

  /* ---------- 通用：弹层 + 提示 ---------- */
  var modalCb=null;
  function openModal(title,html,onOk,wide){ modalCb=onOk||null;
    $("mTitle").textContent=title; $("mBody").innerHTML=html;
    $("mModal").classList.add("show"); $("mModal").classList.toggle("wide",!!wide);
    $("mOk").style.display=onOk?"":"none"; }
  function closeModal(){ $("mModal").classList.remove("show"); modalCb=null; }
  window.mOk=function(){ if(modalCb)modalCb(); };
  window.mClose=closeModal;
  var toastTimer=null;
  function toast(msg){ var t=$("toast"); t.textContent=msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.remove("show");},2600); }
  window.toast=toast;

  /* ---------- 齿轮设置面板（定稿：同步/模式/导入导出/模板全部收在这里） ---------- */
  function openSettings(){ $("setMask").classList.add("show"); $("setPanel").classList.add("show"); }
  function closeSettings(){ $("setMask").classList.remove("show"); $("setPanel").classList.remove("show"); }
  window.openSettings=openSettings; window.closeSettings=closeSettings;
  window.switchDataTab=function(t){
    document.querySelectorAll("#dtabs button").forEach(function(b){ b.classList.toggle("on", b.dataset.t===t); });
    $("paneImport").classList.toggle("hide", t!=="import");
    $("paneExport").classList.toggle("hide", t!=="export");
  };
  document.addEventListener("click", function(e){ var b=e.target.closest && e.target.closest("#dtabs button"); if(b)window.switchDataTab(b.dataset.t); });
  window.onModeChange=function(){ var v=$("modeSel").value; S.CONFIG.mode=v;
    $("syncBox").classList.toggle("hide", v!=="cloud"); paintSync();
    toast(v==="cloud"?"已切换为云端模式":"已切换为本地模式"); };
  window.exportByScope=function(){
    var sc=$("expScope").value; var recs=CACHE.records.slice();
    if(sc==="ng") recs=recs.filter(function(r){return !compute(r).ok;});
    var head=["追溯码","采集时间","工位代号","设备编号","所属工序","工序名称","判据项","单位","标准下限","标准上限","实测值","结果","操作人","参数来源"];
    var lines=[head.join(",")];
    recs.forEach(function(r){var c=compute(r); lines.push([r["追溯码"],r["采集时间"],r["工位代号"]||"",r["设备编号"]||"",r["所属工序"]||"",r["工序名称"]||"",r["判据项"]||"",r["单位"]||"",r["下限"],r["上限"],r["实测值"],(c.ok?"合格":"超差"),r["操作人"]||"",r["参数来源"]||""].join(","));});
    downloadBlob("\ufeff"+lines.join("\r\n"),"数据导出_"+(sc==="ng"?"仅超差":"全部")+"_"+new Date().toISOString().slice(0,10)+".csv","text/csv;charset=utf-8");
    toast("已导出 "+recs.length+" 条记录");
  };

  /* ---------- 启动 ---------- */
  function boot(){
    $("btnStats").addEventListener("click",function(){});
    S.init().then(function(){ refresh().then(function(){ applyRole(); paintSync();
      var ms=$("modeSel"); if(ms)ms.value=S.isCloud()?"cloud":"local";
      var sb=$("syncBox"); if(sb)sb.classList.toggle("hide",!S.isCloud()); }); });
  }
  if(document.readyState!=="loading")boot(); else document.addEventListener("DOMContentLoaded",boot);
})();
