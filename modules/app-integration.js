(function () {
  "use strict";
  // ===== Safe exposure helper =====
  function _expose(name, fn) {
    try {
      window[name] = fn;
    } catch(e) {
      console.warn('[SR] Failed to expose ' + name + ': ' + e.message);
    }
  }

  // ===== Runtime self-check =====
  window.__sr_selfcheck = function() {
    var required = ['openOcrModal','openGraphView','closeGraphView',
      'openRssView','openDashboard','closeDashboard',
      'openTagManagerView','closeTagManagerView',
      'openReadingListView','closeReadingListView',
      'openTimelineView','closeTimelineView','renderTimelineView'];
    var missing = required.filter(function(fn) { return typeof window[fn] !== 'function'; });
    if (missing.length) {
      console.error('[SR] Self-check FAILED, missing: ' + missing.join(', '));
      return false;
    }
    console.log('[SR] Self-check OK: all ' + required.length + ' functions available');
    return true;
  };


  /* === SECTION 1: Command Palette Enhancement === */
  var origGetCmdActions = window.getCmdActions;
  window.getCmdActions = function (q) {
    var items = [];
    if (q && q.startsWith(">")) {
      var cmd = q.slice(1).trim().toLowerCase();
      if ("archive".startsWith(cmd)) {
        var cond = cmd.slice(7).trim();
        items.push({ type: "action", id: "cmd-archive", ic: "archive",
          label: cond ? ">archive " + cond : ">archive 归档",
          sub: "格式: >archive older:365d visited:0", hint: "命令",
          fn: function(){ cmdArchive(cond); } });
      }
      if ("tag".startsWith(cmd)) {
        var tagArg = cmd.slice(3).trim();
        items.push({ type: "action", id: "cmd-tag", ic: "tag",
          label: tagArg ? ">tag " + tagArg : ">tag 批量打标签",
          sub: ">tag +前端 / >tag -旧标签", hint: "命令",
          fn: function(){ cmdTag(tagArg); } });
      }
      if ("export".startsWith(cmd)) {
        var fmt = cmd.slice(6).trim();
        ["obsidian","notion","logseq","opml","csv"].filter(function(f){ return !fmt || f.startsWith(fmt); }).forEach(function(f) {
          items.push({ type: "action", id: "cmd-export-"+f, ic: "down",
            label: "导出 " + f.toUpperCase(), sub: "导出为 " + f, hint: "命令",
            fn: function(){ cmdExport(f); } });
        });
      }
      if ("graph".startsWith(cmd))
        items.push({ type: "action", id: "cmd-graph", ic: "spark", label: "知识图谱", sub: "可视化书签关系", hint: "命令", fn: openGraphView });
      if ("rss".startsWith(cmd))
        items.push({ type: "action", id: "cmd-rss", ic: "note", label: "RSS 订阅", sub: "管理 Feed", hint: "命令", fn: openRssView });
      if ("ocr".startsWith(cmd))
        items.push({ type: "action", id: "cmd-ocr", ic: "spark", label: "图片 OCR", sub: "从图片提取 URL", hint: "命令", fn: openOcrModal });
      if ("fetch".startsWith(cmd))
        items.push({ type: "action", id: "cmd-fetch", ic: "refresh", label: "抓取正文", sub: "获取网页全文", hint: "命令", fn: cmdFetchContent });
      if ("read".startsWith(cmd))
        items.push({ type: "action", id: "cmd-read", ic: "note", label: "稍后读列表", sub: "查看已缓存文章", hint: "命令", fn: openReaderList });
      if ("merge".startsWith(cmd))
        items.push({ type: "action", id: "cmd-merge", ic: "dup", label: "合并重复书签", sub: "检测并合并重复", hint: "命令", fn: cmdMergeDupes });
      if ("summarize".startsWith(cmd))
        items.push({ type: "action", id: "cmd-summarize", ic: "spark", label: "AI 摘要(交互)", sub: "逐条生成并确认", hint: "命令", fn: cmdSummarizeInteractive });
      if ("dashboard".startsWith(cmd))
        items.push({ type: "action", id: "cmd-dashboard", ic: "chart", label: "仪表盘", sub: "数据可视化总览", hint: "命令", fn: openDashboard });
      if ("history".startsWith(cmd) || "commit".startsWith(cmd) || "log".startsWith(cmd))
        items.push({ type: "action", id: "cmd-history", ic: "cam", label: "版本历史", sub: "查看变更和回滚", hint: "命令", fn: openVersionHistory });
      if ("migrate".startsWith(cmd))
        items.push({ type: "action", id: "cmd-migrate", ic: "down", label: "数据迁移向导", sub: "从竞品导入", hint: "命令", fn: openMigrationWizard });
      return items.map(function(d){ return Object.assign({ type: "action" }, d, { score: 100 }); });
    }
    return origGetCmdActions(q);
  };

  /* === SECTION 2: Keyboard Hooks === */
  window.__sr_focusSearch = function() { var s=$("#search"); if(s){s.focus();s.select();} };
  window.__sr_goTop = function() { var c=$("#content"); if(c) c.scrollTop=0; };
  window.__sr_goBottom = function() { var c=$("#content"); if(c) c.scrollTop=c.scrollHeight; };
  window.__sr_openSelected = function() { if(sel.size===1) openBookmark([...sel][0]); else if(lastList.length>0&&lastIdx>=0) openBookmark(lastList[lastIdx].id); };
  window.__sr_editSelected = function() { if(sel.size===1) openDrawer([...sel][0]); else if(lastList.length>0&&lastIdx>=0) openDrawer(lastList[lastIdx].id); };
  window.__sr_newBookmark = function() { openDrawer(null); };
  window.__sr_newFolder = function() { newFolderDialog(view.type==="folder"?view.id:null); };
  window.__sr_toggleStar = function() { if(sel.size===1) toggleStar([...sel][0]); else if(lastList.length>0&&lastIdx>=0) toggleStar(lastList[lastIdx].id); };
  window.__sr_editTags = function() { if(sel.size===1) openBatchTag([...sel]); else if(lastList.length>0&&lastIdx>=0) openBatchTag([lastList[lastIdx].id]); };
  window.__sr_fetchContent = function() { if(sel.size===1) fetchBookmarkContent([...sel][0]); else if(lastList.length>0&&lastIdx>=0) fetchBookmarkContent(lastList[lastIdx].id); };
  window.__sr_summarizeSelected = function() { if(sel.size===1) summarizeBookmark([...sel][0]); else if(lastList.length>0&&lastIdx>=0) summarizeBookmark(lastList[lastIdx].id); };
  window.__sr_toggleSelect = function() { if(lastList.length>0&&lastIdx>=0){var id=lastList[lastIdx].id; if(sel.has(id))sel.delete(id);else sel.add(id);renderMain();} };
  window.__sr_deleteSelected = function() { if(sel.size>0) deleteBookmarks([...sel]); else if(lastList.length>0&&lastIdx>=0) deleteBookmarks([lastList[lastIdx].id]); };
  window.__sr_toggleZen = function() { document.body.classList.toggle("zen-mode"); };
  window.__sr_showKeyboardHelp = function(map) { showKeyboardHelp(map); };
  window.__sr_openBookmarkById = function(id) { openBookmark(id); };
  window.__sr_focusBookmark = function(id) { var el=document.querySelector("[data-bm-id=\""+id+"\"]"); if(el){el.scrollIntoView({behavior:"smooth",block:"center"});el.style.outline="2px solid var(--gold)";setTimeout(function(){el.style.outline="";},2000);} };

  function showKeyboardHelp(map) {
    var existing=document.getElementById("keyboard-help-modal");
    if(existing){existing.remove();return;}
    var html = "<div class=\"kh-card\"><h2>⌈️ 快捷键一览</h2>";
    map.map(function(section){
      html += "<div class=\"kh-section\"><h3>"+section.section+"</h3>";
      section.items.map(function(item){
        html += "<div class=\"kh-row\"><span>"+item.desc+"</span><kbd>"+item.keys+"</kbd></div>";
      });
      html += "</div>";
    });
    html += "</div>";
    var overlay=document.createElement("div");
    overlay.id="keyboard-help-modal";
    overlay.innerHTML = html;
    overlay.addEventListener("click",function(e){if(e.target===overlay)overlay.remove();});
    document.body.appendChild(overlay);
  }

  function openOcrModal() {
    closeCmdPalette();
    var html = "<div id=\"ocrModal\" class=\"modal-mask show\" style=\"z-index:200;\">";
    html += "<div class=\"modal-card\" style=\"width:min(700px,94vw);\">";
    html += "<div class=\"modal-top\"><div class=\"modal-title\">📷 图片 OCR 识别</div><button class=\"modal-close\" onclick=\"$(\'#ocrModal\').remove()\">×</button></div>";
    html += "<div class=\"ocr-dropzone\" id=\"ocrDropzone\"><div>🖼️</div><div>拖入图片或点击选择</div><div>支持 PNG、JPG、截图粘贴 (Ctrl+V)</div><input type=\"file\" id=\"ocrFile\" accept=\"image/*\" style=\"display:none;\"></div>";
    html += "<div class=\"ocr-preview-list\" id=\"ocrPreviewList\"></div>";
    html += "<div><button class=\"btn primary\" id=\"ocrImportBtn\" disabled>导入选中项 (0)</button><button class=\"btn ghost\" onclick=\"$(\'#ocrModal\').remove()\">取消</button></div>";
    html += "</div></div>";
    document.body.insertAdjacentHTML("beforeend", html);
    var dz=$("#ocrDropzone"), fileInput=$("#ocrFile"), ocrResults=[];
    dz.onclick=function(){fileInput.click();};
    fileInput.onchange=function(e){if(e.target.files[0]) processOcrImage(e.target.files[0]);};
    dz.addEventListener("dragover",function(e){e.preventDefault();dz.classList.add("over");});
    dz.addEventListener("dragleave",function(){dz.classList.remove("over");});
    dz.addEventListener("drop",function(e){e.preventDefault();dz.classList.remove("over");if(e.dataTransfer.files[0]) processOcrImage(e.dataTransfer.files[0]);});
    document.addEventListener("paste", function onPaste(e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (var j=0; j<items.length; j++) {
        if (items[j].type.startsWith("image/")) {
          e.preventDefault(); processOcrImage(items[j].getAsFile());
          document.removeEventListener("paste", onPaste); break;
        }
      }
    });
    $("#ocrImportBtn").onclick=function(){
      var checked=ocrResults.filter(function(r){return r._checked;});
      var imported=0;
      checked.forEach(function(r){
        var bm={id:uid("bm"),title:r._title||r.url||"OCR 导入",url:r.url||"",tags:r._tags||"",notes:"",folderId:r._folder||(view.type==="folder"?view.id:"")||"",createdAt:Date.now(),visits:0,source:"ocr"};
        if(bm.url&&!DB.bookmarks[bm.id]){addBookmark(bm,bm.folderId||undefined);imported++;}
      });
      $("#ocrModal").remove();
      toast("已导入 "+imported+" 条书签","ok");
      renderAll();
    };
    function renderOcrPreview() {
      var list=$("#ocrPreviewList");
      if(ocrResults.length===0){list.innerHTML="";return;}
      list.innerHTML=ocrResults.map(function(r,i){
        return "<div class=\"ocr-item\"><input type=\"checkbox\" class=\"ocr-check\" "+(r._checked?"checked=\"\"":"")+" data-idx=\""+i+"\"><div class=\"ocr-text\"><input value=\""+esc(r.url)+"\" data-idx=\""+i+"\" style=\"width:100%;\"><input value=\""+esc(r._title)+"\" data-field=\"title\" data-idx=\""+i+"\" style=\"margin-top:4px;width:100%;\"></div><span class=\"ocr-conf "+((r._confidence>=70?"high":r._confidence>=40?"medium":"low"))+"\">"+Math.round(r._confidence)+"%</span><span class=\"ocr-del\" data-idx=\""+i+"\">✕</span></div>";
      }).join("");
      list.querySelectorAll(".ocr-check").forEach(function(el){el.onchange=function(){ocrResults[+el.dataset.idx]._checked=el.checked;updateImportBtn();};});
      list.querySelectorAll("input[data-field]").forEach(function(el){el.oninput=function(){var idx=+el.dataset.idx;if(el.dataset.field==="title")ocrResults[idx]._title=el.value;};});
      list.querySelectorAll(".ocr-del").forEach(function(el){el.onclick=function(){ocrResults.splice(+el.dataset.idx,1);renderOcrPreview();};});
      updateImportBtn();
    }
    function updateImportBtn(){var c=ocrResults.filter(function(r){return r._checked;}).length;$("#ocrImportBtn").textContent="导入选中项 ("+c+")";$("#ocrImportBtn").disabled=c===0;}
    async function processOcrImage(file) {
      toast("识别中...","info");
      var result=await OCREngine.recognize(file,{dockerUrl:settings.sync.nas&&settings.sync.nas.url,apiKey:settings.sync.nas&&settings.sync.nas.apiKey});
      if(result.urls.length>0){result.urls.forEach(function(url){ocrResults.push({_checked:true,url:url,_title:"",_tags:"",_folder:"",_confidence:result.confidence,text:result.text});});}
      else{ocrResults.push({_checked:true,url:"",_title:result.text.slice(0,50),_tags:"",_folder:"",_confidence:result.confidence,text:result.text});}
      renderOcrPreview();
      toast("识别完成 ("+result.source+", "+Math.round(result.confidence)+"%)","ok");
    }
  }

  function fetchBookmarkContent(id) {
    var bm=DB.bookmarks[id]; if(!bm) return;
    bm.contentStatus="fetching"; renderMain();
    var opts={dockerUrl:settings.sync.nas&&settings.sync.nas.url,apiKey:settings.sync.nas&&settings.sync.nas.apiKey,localProxyUrl:settings.content&&settings.content.localProxyUrl,proxyUrl:settings.content&&settings.content.corsProxy};
    ContentFetcher.fetch(bm.url,opts).then(function(result){
      if(result.contentStatus==="fetched"){
        bm.content=result.content;bm.excerpt=result.excerpt||(result.textContent||"").slice(0,200);
        bm.wordCount=result.wordCount;bm.readingTime=result.readingTime;bm.contentStatus="fetched";
        bm.fetchedAt=result.fetchedAt;bm.fetchSource=result.source;touch();
        toast("已抓取正文 ("+result.wordCount+" 字, "+result.source+")","ok");
      } else { bm.contentStatus="failed"; toast("抓取失败","err"); }
      renderAll();
    });
  }
  function cmdFetchContent() { closeCmdPalette(); if(sel.size>0){sel.forEach(function(id){fetchBookmarkContent(id);});}else{toast("请先选择书签","info");} }

  var _readerBmId=null;
  function openReader(id){var bm=DB.bookmarks[id];if(!bm)return;_readerBmId=id;if(window.ReadingStats&&id)_readerStartTime=Date.now();$("#readerTitle").textContent=bm.title||bm.url;$("#readerMeta").textContent=hostOf(bm.url)+" · "+(bm.readingTime||"?")+" 分钟阅读";$("#readerView").classList.remove("hidden");readerRender(bm);bm.read=true;bm.readProgress=bm.readProgress||0;touch();}
  function readerRender(bm){var el=$("#readerContent");if(bm.content){el.innerHTML=bm.content;}else if(bm.excerpt){el.innerHTML="<p>"+esc(bm.excerpt)+"</p>";}else{el.innerHTML="<p>暂无内容</p>";}}
  function readerFetchContent(){if(_readerBmId)fetchBookmarkContent(_readerBmId);}
  function readerToggleRead(){var bm=DB.bookmarks[_readerBmId];if(!bm)return;bm.read=!bm.read;toast(bm.read?"已标记为已读":"已标记为未读","ok");touch();}
  function readerSummarize(){if(_readerBmId)summarizeBookmark(_readerBmId);}
  function closeReaderView(){$("#readerView").classList.add("hidden");_readerBmId=null;renderAll();}
  function openReaderList(){closeCmdPalette();closeAllViews();view={type:"smart",id:"readlist"};renderAll();}

  function summarizeBookmark(id) {
    var bm=DB.bookmarks[id]; if(!bm) return;
    var useDocker=!!(settings.sync.nas&&settings.sync.nas.url);
    var useFrontend=!!(settings.llm&&settings.llm.directApiKey);
    if(!useDocker&&!useFrontend){toast("请先在设置中配置 LLM API","info");return;}
    toast("生成摘要中...","info");
    var apiUrl, apiKey, body;
    if(useDocker){apiUrl=settings.sync.nas.url.replace(/\/+$/,"")+"/api/summarize";apiKey=settings.sync.nas.apiKey;body={url:bm.url,content:bm.content,excerpt:bm.excerpt};}
    else{apiUrl=(settings.llm.apiUrl||"https://api.openai.com/v1")+"/chat/completions";apiKey=settings.llm.directApiKey;body={model:settings.llm.model||"gpt-4o-mini",messages:[{role:"system",content:"生成3句话摘要、3-5个关键词、优先级(1-5)。返回JSON"},{role:"user",content:(bm.excerpt||bm.content||bm.title||"").slice(0,4000)}],temperature:0.3,max_tokens:500};}
    fetch(apiUrl,{method:"POST",headers:Object.assign({"Content-Type":"application/json"},apiKey?{Authorization:"Bearer "+apiKey}:{}),body:JSON.stringify(body)})
      .then(function(r){return r.ok?r.json():Promise.reject(new Error("HTTP "+r.status));})
      .then(function(data){var summary=data.summary||"",keywords=data.keywords||[];if(!useDocker&&data.choices&&data.choices[0]&&data.choices[0].message){var raw=data.choices[0].message.content;try{var match=raw.match(/\{[\s\S]*\}/);var parsed=JSON.parse(match?match[0]:raw);summary=parsed.summary||raw;keywords=parsed.keywords||[];}catch(e){summary=raw;}}showSummaryDialog(id,summary,keywords);})
      .catch(function(e){toast("摘要生成失败: "+e.message,"err");});
  }
  function showSummaryDialog(id,summary,keywords){
    var bm=DB.bookmarks[id];
    var html="<div id=\"sumModal\" class=\"modal-mask show\"><div class=\"modal-card\" style=\"width:min(520px,92vw);\"><div class=\"modal-top\"><div class=\"modal-title\">🤖 AI 摘要 · "+esc((bm.title||"").slice(0,30))+"</div><button class=\"modal-close\" onclick=\"$(\'#sumModal\').remove()\">×</button></div><div class=\"field\"><label>摘要</label><textarea id=\"sumText\" style=\"width:100%;min-height:100px;\">"+esc(summary)+"</textarea></div><div class=\"field\"><label>关键词标签</label><input type=\"text\" id=\"sumTags\" value=\""+esc((keywords||[]).join(", "))+"\" style=\"width:100%;\"></div><div><button class=\"btn primary\" id=\"sumConfirm\">确认写入</button><button class=\"btn ghost\" id=\"sumSkip\">跳过</button></div></div></div>";
    document.body.insertAdjacentHTML("beforeend",html);
    $("#sumConfirm").onclick=function(){bm.notes=($("#sumText").value||"").trim();var tags=$("#sumTags").value.split(",").map(function(t){return t.trim();}).filter(Boolean);if(tags.length){var existing=(bm.tags||"").split(",").map(function(t){return t.trim();}).filter(Boolean);bm.tags=existing.concat(tags.filter(function(t){return existing.indexOf(t)===-1;})).join(", ");}$("#sumModal").remove();toast("摘要已写入","ok");touch();renderAll();};
    $("#sumSkip").onclick=function(){$("#sumModal").remove();};
  }
  function cmdSummarizeInteractive(){closeCmdPalette();var targets=sel.size>0?[...sel]:(lastList.length>0&&lastIdx>=0?[lastList[lastIdx].id].filter(Boolean):[]);if(targets.length===0){toast("请先选择书签","info");return;}var idx=0;function next(){if(idx>=targets.length){toast("全部处理完成","ok");return;}summarizeBookmark(targets[idx]);idx++;}next();}

  function closeAllViews(){["graphView","rssView","dashboardView","vhView","tagManagerView","readingListView","timelineView","readerView"].forEach(function(id){var el=document.getElementById(id);if(el)el.classList.add("hidden");});if(window.GraphView)window.GraphView.destroy();}
  function openGraphView(){closeCmdPalette();closeAllViews();$("#graphView").classList.remove("hidden");refreshGraph();}
  function refreshGraph(){var container=$("#graphContainer");if(window.GraphView){window.GraphView.render(container,DB);}else{container.innerHTML="<div style=\"padding:40px;text-align:center;color:var(--ink3);\">图谱模块加载中...</div>";}}
  function closeGraphView(){$("#graphView").classList.add("hidden");if(window.GraphView)window.GraphView.destroy();}

  var _rssCurrentFeed=null;
  async function openRssView(){closeCmdPalette();closeAllViews();$("#rssView").classList.remove("hidden");await refreshRssFeedList();}
  async function refreshRssFeedList(){
    var dockerUrl=settings.sync.nas&&settings.sync.nas.url;var apiKey=settings.sync.nas&&settings.sync.nas.apiKey;
    var data=window.RssReader?await RssReader.getFeeds(dockerUrl,apiKey):{feeds:[]};
    var feeds=data.feeds||[];var list=$("#rssFeedList");
    if(feeds.length===0){list.innerHTML="<div style=\"color:var(--ink4);text-align:center;padding:20px;\">暂无订阅<br>点击+添加</div>";}
    else{list.innerHTML=feeds.map(function(f){return "<div class=\"rss-feed-item "+(_rssCurrentFeed===f.id?"active":"")+"\" data-id=\""+f.id+"\"><span class=\"rss-name\">"+esc(f.name||hostOf(f.url))+"</span>"+(f.unreadCount?"<span class=\"rss-badge\">"+f.unreadCount+"</span>":"")+(f.virtual?"<span style=\"font-size:9px;color:var(--violet);\">网页</span>":"")+"</div>";}).join("");
    list.querySelectorAll(".rss-feed-item").forEach(function(el){el.onclick=function(){_rssCurrentFeed=el.dataset.id;refreshRssFeedList().then(function(){loadRssItems(el.dataset.id);});};});}
  }
  async function loadRssItems(feedId){
    var dockerUrl=settings.sync.nas&&settings.sync.nas.url;var apiKey=settings.sync.nas&&settings.sync.nas.apiKey;
    var data=window.RssReader?await RssReader.getItems(feedId,dockerUrl,apiKey):{items:[]};
    var items=data.items||[];$("#rssViewTitle").textContent="文章列表";
    $("#rssViewActions").innerHTML="<button class=\"btn sm\" onclick=\"refreshRssItems()\">刷新</button>";
    var list=$("#rssItemList");
    if(items.length===0){list.innerHTML="<div style=\"color:var(--ink4);padding:20px;\">暂无文章</div>";}
    else{list.innerHTML=items.slice(0,50).map(function(item){return "<div class=\"rss-item "+(item.read?"read":"")+"\" data-link=\""+esc(item.link)+"\"><div class=\"rss-title\">"+esc(item.title)+"</div>"+(item.summary?"<div class=\"rss-summary\">"+esc(item.summary)+"</div>":"")+"<div class=\"rss-meta\"><span>"+(item.pubDate?new Date(item.pubDate).toLocaleDateString("zh-CN"):"")+"</span><button class=\"btn ghost\" onclick=\"rssSaveAsBookmark(\'"+esc(item.link)+"\',\'"+esc(item.title)+"\')\">收藏</button></div></div>";}).join("");
    list.querySelectorAll(".rss-item").forEach(function(el){el.onclick=function(e){if(!e.target.closest("button"))window.open(el.dataset.link,"_blank");};});}
  }
  async function refreshRssItems(){if(!_rssCurrentFeed)return;var dockerUrl=settings.sync.nas&&settings.sync.nas.url;var apiKey=settings.sync.nas&&settings.sync.nas.apiKey;if(window.RssReader)await RssReader.refreshFeed(_rssCurrentFeed,dockerUrl,apiKey);await loadRssItems(_rssCurrentFeed);await refreshRssFeedList();}
  function rssSaveAsBookmark(link,title){var bm={id:uid("bm"),title:title||link,url:link,tags:"rss",notes:"",folderId:"",createdAt:Date.now(),visits:0,source:"rss"};addBookmark(bm,undefined);toast("已收藏为书签","ok");touch();renderAll();}
  function openRssAdd(){
    var html="<div id=\"rssAddModal\" class=\"modal-mask show\"><div class=\"modal-card\" style=\"width:min(480px,92vw);\"><div class=\"modal-top\"><div class=\"modal-title\">📡 添加订阅源</div><button class=\"modal-close\" onclick=\"$(\'#rssAddModal\').remove()\">×</button></div><div class=\"field\"><label>URL</label><input type=\"text\" id=\"rssAddUrl\" placeholder=\"https://example.com/feed.xml\" class=\"inp mono\" style=\"width:100%;\"></div><div class=\"field\"><label>名称 (可选)</label><input type=\"text\" id=\"rssAddName\" class=\"inp\" style=\"width:100%;\"></div><div><button class=\"btn\" id=\"rssDiscoverBtn\" style=\"flex:1;\">🔍 自动发现</button><button class=\"btn primary\" id=\"rssAddBtn\" style=\"flex:1;\">添加</button></div><div id=\"rssDiscoverResults\"></div></div></div>";
    document.body.insertAdjacentHTML("beforeend",html);
    $("#rssAddBtn").onclick=async function(){var url=$("#rssAddUrl").value.trim();var name=$("#rssAddName").value.trim();if(!url)return toast("请输入 URL","err");try{if(window.RssReader){await RssReader.addFeed(url,name,settings.sync.nas&&settings.sync.nas.url,settings.sync.nas&&settings.sync.nas.apiKey);$("#rssAddModal").remove();await refreshRssFeedList();toast("已添加订阅","ok");}}catch(e){toast(e.message,"err");}};
    $("#rssDiscoverBtn").onclick=async function(){var url=$("#rssAddUrl").value.trim();if(!url)return toast("请输入网页 URL","err");$("#rssDiscoverResults").innerHTML="<div>探测中...</div>";if(window.RssReader){var feeds=await RssReader.discover(url,settings.sync.nas&&settings.sync.nas.url,settings.sync.nas&&settings.sync.nas.apiKey);if(feeds.length===0){$("#rssDiscoverResults").innerHTML="<div>未找到标准 RSS,<button class=\"btn sm\" id=\"rssConvertBtn\">转为网页订阅</button></div>";$("#rssConvertBtn").onclick=async function(){try{await RssReader.addWebSource(url,"",settings.sync.nas&&settings.sync.nas.url,settings.sync.nas&&settings.sync.nas.apiKey);$("#rssAddModal").remove();await refreshRssFeedList();toast("已创建网页订阅","ok");}catch(e){toast(e.message,"err");}};}else{$("#rssDiscoverResults").innerHTML="<div>找到 "+feeds.length+" 个 Feed:</div>"+feeds.map(function(f){return "<div style=\"display:flex;justify-content:space-between;align-items:center;\"><span>"+esc(f.url)+"</span><button class=\"btn sm\" onclick=\"$(\'#rssAddUrl\').value=\'"+esc(f.url)+"\';\">选择</button></div>";}).join("");}}};
  }
  function closeRssView(){$("#rssView").classList.add("hidden");_rssCurrentFeed=null;}

  function cmdExport(format){
    closeCmdPalette();
    if(!window.KnowledgeExport){toast("导出模块未加载","err");return;}
    var stamp=function(){var d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0");};
    switch(format){
      case "obsidian":var files=KnowledgeExport.toObsidian(DB);files.forEach(function(f){dl(f.path.replace(/^\//,""),f.content,"text/markdown");});toast("已导出 "+files.length+" 个 Obsidian 笔记","ok");break;
      case "notion":dl("star-reader-notion-"+stamp()+".csv",KnowledgeExport.toNotionCsv(DB),"text/csv");toast("已导出 Notion CSV","ok");break;
      case "logseq":var lfiles=KnowledgeExport.toLogseq(DB);lfiles.forEach(function(f){dl(f.path.replace(/^\//,""),f.content,"text/markdown");});toast("已导出 "+lfiles.length+" 个 Logseq 页面","ok");break;
      case "opml":dl("star-reader-"+stamp()+".opml",KnowledgeExport.toOpml(DB),"text/xml");toast("已导出 OPML","ok");break;
      case "csv":dl("star-reader-"+stamp()+".csv",KnowledgeExport.toCsv(DB),"text/csv");toast("已导出 CSV","ok");break;
      default:toast("未知格式: "+format,"err");
    }
  }

  function openDashboard(){closeCmdPalette();closeAllViews();$("#dashboardView").classList.remove("hidden");refreshDashboard();}
  async function refreshDashboard(){var grid=$("#dashboardGrid");var dockerUrl=settings.sync.nas&&settings.sync.nas.url;var apiKey=settings.sync.nas&&settings.sync.nas.apiKey;var rssData=window.RssReader?await RssReader.getFeeds(dockerUrl,apiKey):{feeds:[]};if(window.Dashboard){Dashboard.render(grid,DB,{rssFeeds:rssData.feeds||[]});}
  if(window.ReadingStats){var statsGrid=grid.querySelector('.rs-stats-widget');if(!statsGrid){statsGrid=document.createElement('div');statsGrid.className='rs-stats-widget';grid.appendChild(statsGrid);}ReadingStats.init(statsGrid,DB,{rssFeeds:rssData.feeds||[]});}}
  function closeDashboard(){$("#dashboardView").classList.add("hidden");}

  function openVersionHistory(){closeCmdPalette();closeAllViews();$("#vhView").classList.remove("hidden");refreshVersionTimeline();}
  async function refreshVersionTimeline(){
    var container=$("#vhTimeline");
    if(!window.VersionControl){container.innerHTML="<div>版本模块未加载</div>";return;}
    var commits=await VersionControl.getHistory("main",50);
    if(commits.length===0){container.innerHTML="<div style=\"text-align:center;color:var(--ink4);\">暂无版本记录</div>";return;}
    container.innerHTML=commits.map(function(c){return "<div class=\"vh-commit\"><div class=\"vh-info\"><div class=\"vh-msg\">"+esc(c.message)+"</div><div class=\"vh-meta\">"+new Date(c.timestamp).toLocaleString("zh-CN")+" · "+c.bookmarkCount+" 书签 / "+c.folderCount+" 文件夹</div><div class=\"vh-diff\">"+esc(formatDiff(c.diff))+"</div></div><div><button class=\"btn ghost\" onclick=\"vhRollback(\'"+c.id+"\')\">回滚</button></div></div>";}).join("");
  }
  function formatDiff(diff){var p=[];if(diff.added&&diff.added.length)p.push("+"+diff.added.length+" 新增");if(diff.modified&&diff.modified.length)p.push("~"+diff.modified.length+" 修改");if(diff.deleted&&diff.deleted.length)p.push("-"+diff.deleted.length+" 删除");return p.join(", ")||"无变更";}
  async function vhRollback(commitId){if(!confirm("回滚到此版本?"))return;if(window.VersionControl){var snapshot=await VersionControl.rollback(commitId);if(snapshot){DB.bookmarks=snapshot.bookmarks;DB.folders=snapshot.folders;touch();renderAll();await refreshVersionTimeline();toast("已回滚","ok");}}}
  function openCommitDialog(){
    var html="<div id=\"commitModal\" class=\"modal-mask show\"><div class=\"modal-card\" style=\"width:min(440px,92vw);\"><div class=\"modal-top\"><div class=\"modal-title\">📝 手动提交</div><button class=\"modal-close\" onclick=\"$(\'#commitModal\').remove()\">×</button></div><div class=\"field\"><label>提交信息</label><input type=\"text\" id=\"commitMsg\" placeholder=\"描述这次变更...\" class=\"inp\" style=\"width:100%;\"></div><div><button class=\"btn primary\" id=\"commitConfirm\">提交</button><button class=\"btn ghost\" onclick=\"$(\'#commitModal\').remove()\">取消</button></div></div></div>";
    document.body.insertAdjacentHTML("beforeend",html);
    $("#commitConfirm").onclick=async function(){var msg=$("#commitMsg").value.trim()||"手动提交";if(window.VersionControl)await VersionControl.commit(DB,msg,"main");$("#commitModal").remove();await refreshVersionTimeline();toast("已提交","ok");};
    setTimeout(function(){$("#commitMsg").focus();},100);
  }
  function closeVersionHistory(){$("#vhView").classList.add("hidden");}

  function openMigrationWizard(){
    closeCmdPalette();
    var step=0, detectedFormat=null, parsedData=null;
    var html="<div id=\"mwModal\" class=\"modal-mask show\"><div class=\"modal-card\" style=\"width:min(600px,94vw);\"><div class=\"modal-top\"><div class=\"modal-title\">📦 数据迁移向导</div><button class=\"modal-close\" onclick=\"$(\'#mwModal\').remove()\">×</button></div><div class=\"mw-steps\"><div class=\"mw-step "+(step===0?"active":(step>0?"done":""))+"\">1.选择来源</div><div class=\"mw-step "+(step===1?"active":(step>1?"done":""))+"\">2.上传文件</div><div class=\"mw-step "+(step===2?"active":(step>2?"done":""))+"\">3.预览导入</div></div><div id=\"mwBody\"></div></div></div>";
    document.body.insertAdjacentHTML("beforeend",html);
    function renderMwStep(){
      var body=$("#mwBody");
      if(step===0){var btns=["Raindrop.io","Pinboard","Pocket","Instapaper","Wallabag","浏览器 HTML"];body.innerHTML="<div style=\"display:grid;grid-template-columns:1fr 1fr;gap:10px;\">"+btns.map(function(src){return "<button class=\"btn\" style=\"padding:16px;text-align:left;\" onclick=\"window.__mwSelectSource(\'"+src+"\')\"><div style=\"font-weight:600;\">"+src+"</div><div style=\"font-size:11px;color:var(--ink4);margin-top:4px;\">"+getSrcHint(src)+"</div></button>";}).join("")+"</div>";}
      else if(step===1){body.innerHTML="<div class=\"ocr-dropzone\" id=\"mwDropzone\"><div>📄</div><div>拖入文件或点击选择</div><div>"+(detectedFormat?"检测到: "+detectedFormat:"支持 JSON / XML / HTML / CSV")+"</div><input type=\"file\" id=\"mwFile\" style=\"display:none;\"></div>";var dz2=$("#mwDropzone"),fi=$("#mwFile");dz2.onclick=function(){fi.click();};fi.onchange=function(e){if(e.target.files[0])handleMwFile(e.target.files[0]);};dz2.addEventListener("dragover",function(e){e.preventDefault();dz2.classList.add("over");});dz2.addEventListener("dragleave",function(){dz2.classList.remove("over");});dz2.addEventListener("drop",function(e){e.preventDefault();dz2.classList.remove("over");if(e.dataTransfer.files[0])handleMwFile(e.dataTransfer.files[0]);});}
      else if(step===2){body.innerHTML="<div style=\"text-align:center;padding:20px;\"><div style=\"font-size:36px;font-family:var(--disp);color:var(--gold);\">"+(parsedData&&parsedData.bookmarks?parsedData.bookmarks.length:0)+"</div><div>个书签 + "+(parsedData&&parsedData.folders?parsedData.folders.length:0)+" 个文件夹</div><div>来源: "+(detectedFormat||"未知")+"</div><div><button class=\"btn primary\" id=\"mwImportBtn\">导入</button><button class=\"btn ghost\" onclick=\"step=0;renderMwStep()\">返回</button></div></div>";$("#mwImportBtn").onclick=function(){if(!window.MigrationWizard||!parsedData)return;var imported=0;parsedData.bookmarks.forEach(function(bm){var id=uid("bm");DB.bookmarks[id]={id:id,title:bm.title||"",url:bm.url||"",tags:bm.tags||"",notes:bm.notes||"",folderId:bm.folderId||"",createdAt:bm.createdAt||Date.now(),visits:0,source:"migration"};if(DB.bookmarks[id].url)imported++;});(parsedData.folders||[]).forEach(function(f){DB.folders[f.id]={id:f.id,name:f.name||"导入",parentId:f.parentId||""};});touch();renderAll();step=3;renderMwStep();toast("已导入 "+imported+" 条书签","ok");};}
      else{body.innerHTML="<div style=\"text-align:center;padding:20px;color:var(--green);\">✓ 导入完成!</div>";}
    }
    function handleMwFile(file){var reader=new FileReader();reader.onload=function(){try{if(window.MigrationWizard){parsedData=MigrationWizard.parse(reader.result,file.name);detectedFormat=MigrationWizard.formatLabel(parsedData.format);}else{parsedData=parseNetscape(reader.result);detectedFormat="浏览器 HTML";}step=2;renderMwStep();}catch(e){toast("解析失败: "+e.message,"err");}};reader.readAsText(file);}
    window.__mwSelectSource=function(src){detectedFormat=src;step=1;renderMwStep();};
  }
  function getSrcHint(src){var h={"Raindrop.io":"JSON 导出文件",Pinboard:"JSON 或 XML",Pocket:"HTML 导出",Instapaper:"CSV 文件",Wallabag:"JSON 导出","浏览器 HTML":"Netscape 格式"};return h[src]||"";}

  function cmdArchive(condition){
    closeCmdPalette();var ids=[];
    for(var id in DB.bookmarks){var bm=DB.bookmarks[id];if(bm.archived)continue;var match=true;
    if(condition){var om=condition.match(/older:(\d+)d/);if(om){var cutoff=Date.now()-parseInt(om[1])*86400000;if((bm.createdAt||0)>cutoff)match=false;}var vm=condition.match(/visited:(\d+)/);if(vm){if((bm.visits||0)>parseInt(vm[1]))match=false;}}
    if(match)ids.push(id);}
    if(ids.length===0){toast("没有符合条件的书签","info");return;}
    if(confirm("将 "+ids.length+" 条书签归档，确认?")){takeSnapshot("命令归档");archiveBookmarks(ids);toast("已归档 "+ids.length+" 条","ok");}
  }
  function cmdTag(tagArg){
    closeCmdPalette();if(!tagArg){toast("用法: >tag +前端 或 >tag -旧标签","info");return;}
    var addMode=tagArg.startsWith("+"),removeMode=tagArg.startsWith("-"),tag=tagArg.slice(1).trim();if(!tag)return;
    var targets=sel.size>0?[...sel]:[];if(targets.length===0){toast("请先选择书签","info");return;}
    targets.forEach(function(id){var bm=DB.bookmarks[id];if(!bm)return;var tags=(bm.tags||"").split(",").map(function(t){return t.trim();}).filter(Boolean);if(addMode&&tags.indexOf(tag)===-1)tags.push(tag);if(removeMode){var idx=tags.indexOf(tag);if(idx>-1)tags.splice(idx,1);}bm.tags=tags.join(", ");});
    touch();renderAll();toast((addMode?"已添加":"已移除")+"标签 \""+tag+"\" ("+targets.length+" 项)","ok");
  }
  function cmdMergeDupes(){
    closeCmdPalette();var seen=new Map(),dupes=[];
    for(var id in DB.bookmarks){var bm=DB.bookmarks[id];if(bm.archived)continue;var nu=normUrl(bm.url);if(seen.has(nu))dupes.push(id);else seen.set(nu,id);}
    if(dupes.length===0){toast("未发现重复书签","ok");return;}
    if(confirm("发现 "+dupes.length+" 条重复书签，归档重复项?")){takeSnapshot("去重归档");archiveBookmarks(dupes);toast("已归档 "+dupes.length+" 条重复","ok");}
  }

  var origRenderMain=window.renderMain;
  window.renderMain=function(){var c=$("#content");if(searchQ){renderSearch(c);return;}if(view.type==="smart"&&view.id==="readlist"){renderReadList(c);return;}return origRenderMain();};
  function renderReadList(container){var items=Object.values(DB.bookmarks).filter(function(b){return b.contentStatus==="fetched"&&!b.archived;});items.sort(function(a,b){return(b.fetchedAt||0)-(a.fetchedAt||0);});
  if(items.length===0){container.innerHTML="<div style=\"text-align:center;color:var(--ink3);\"><div style=\"font-size:40px;margin-bottom:12px;\">📖</div><div>稍后读列表为空</div></div>";return;}
  container.innerHTML="<div><h2 style=\"font-family:var(--disp);margin-bottom:14px;\">📖 稍后读 ("+items.length+")</h2>"+items.map(function(bm){return "<div style=\"padding:14px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:10px;display:flex;align-items:center;gap:12px;\"><div style=\"flex:1;min-width:0;\"><div style=\"font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;color:var(--ink);\" onclick=\"openReader(\'"+bm.id+"\')\">"+esc(bm.title||bm.url)+"</div><div style=\"font-size:11px;color:var(--ink4);margin-top:4px;\">"+hostOf(bm.url)+" · "+(bm.readingTime||"?")+"分钟 · "+(bm.wordCount||"?")+"字 "+(bm.read?"· ✓ 已读":"")+"</div></div><span class=\"cs-badge cs-fetched\">"+bm.fetchSource+"</span><button class=\"btn sm\" onclick=\"openReader(\'"+bm.id+"\')\">阅读</button></div>";}).join("")+"</div>";}

  function addSettingsSections(){
    var dataPane=document.querySelector("[data-spane=\"data\"]");
    if(dataPane&&!dataPane.querySelector("#setLocalProxy")){
      var html="<div style=\"margin-top:20px;border-top:1px solid var(--line);padding-top:16px;\"><div style=\"font-weight:600;margin-bottom:10px;\">📄 正文抓取</div><div class=\"field\"><label>本机代理地址 (可选)</label><input class=\"inp mono\" id=\"setLocalProxy\" placeholder=\"http://localhost:3722\" value=\""+esc((settings.content&&settings.content.localProxyUrl)||"")+"\"></div><div class=\"field\"><label>CORS 代理 (可选)</label><input class=\"inp mono\" id=\"setCorsProxy\" placeholder=\"https://corsproxy.io/?\" value=\""+esc((settings.content&&settings.content.corsProxy)||"")+"\"></div></div>";
      html += "<div style=\"margin-top:16px;border-top:1px solid var(--line);padding-top:16px;\"><div style=\"font-weight:600;margin-bottom:10px;\">⌨️ 快捷键</div><label style=\"display:flex;align-items:center;gap:8px;cursor:pointer;\"><input type=\"checkbox\" id=\"setKeyboardNav\""+((settings.ui&&settings.ui.keyboardNav)?" checked":"")+"> 启用完整快捷键体系</label></div>";
      html += "<div style=\"margin-top:16px;border-top:1px solid var(--line);padding-top:16px;\"><div style=\"font-weight:600;margin-bottom:10px;\">🤖 AI 设置</div><div class=\"field\"><label>LLM API URL (前端直连)</label><input class=\"inp mono\" id=\"setLlmUrl\" placeholder=\"https://api.openai.com/v1\" value=\""+esc((settings.llm&&settings.llm.apiUrl)||"")+"\"></div><div class=\"field\"><label>API Key</label><input class=\"inp mono\" id=\"setLlmKey\" type=\"password\" placeholder=\"sk-...\" value=\""+esc((settings.llm&&settings.llm.directApiKey)||"")+"\"></div><div class=\"field\"><label>模型</label><input class=\"inp mono\" id=\"setLlmModel\" placeholder=\"gpt-4o-mini\" value=\""+esc((settings.llm&&settings.llm.model)||"gpt-4o-mini")+"\"></div></div>";
      html += "<div style=\"margin-top:16px;border-top:1px solid var(--line);padding-top:16px;\"><div style=\"font-weight:600;margin-bottom:10px;\">🔐 端到端加密</div><label style=\"display:flex;align-items:center;gap:8px;cursor:pointer;\"><input type=\"checkbox\" id=\"setE2eEncrypt\""+((settings.sync&&settings.sync.e2eEnabled)?" checked":"")+"> 启用端到端加密同步</label></div>";
      dataPane.insertAdjacentHTML("beforeend",html);
      var kbCb=dataPane.querySelector("#setKeyboardNav");if(kbCb)kbCb.onchange=function(){settings.ui=settings.ui||{};settings.ui.keyboardNav=kbCb.checked;if(kbCb.checked&&window.KeyboardNav)KeyboardNav.init();if(!kbCb.checked&&window.KeyboardNav)KeyboardNav.destroy();persistSettings();};
    }
    var syncPane=document.querySelector("[data-spane=\"sync\"]");
    if(syncPane&&!syncPane.querySelector("#setChromeSync")){
      var html2="<div style=\"margin-top:20px;border-top:1px solid var(--line);padding-top:16px;\"><div style=\"font-weight:600;margin-bottom:10px;\">🌐 浏览器书签同步</div><label style=\"display:flex;align-items:center;gap:8px;cursor:pointer;\"><input type=\"checkbox\" id=\"setChromeSync\""+((settings.sync&&settings.sync.chromeSync)?" checked":"")+"> 双向同步 Chrome 书签</label><div id=\"chromeSyncActions\" style=\"margin-top:8px;"+((settings.sync&&settings.sync.chromeSync)?"":"opacity:.5;pointer-events:none;")+"><div style=\"display:flex;gap:8px;margin-top:8px;\"><button class=\"btn sm\" id=\"chromeImportBtn\">← 从 Chrome 导入</button><button class=\"btn sm\" id=\"chromeExportBtn\">→ 导出到 Chrome</button></div></div></div>";
      syncPane.insertAdjacentHTML("beforeend",html2);
      var csCb=syncPane.querySelector("#setChromeSync");if(csCb)csCb.onchange=function(){var actions=document.getElementById("chromeSyncActions");actions.style.opacity=csCb.checked?"1":".5";actions.style.pointerEvents=csCb.checked?"auto":"none";settings.sync=settings.sync||{};settings.sync.chromeSync=csCb.checked;persistSettings();if(csCb.checked&&typeof chrome!=="undefined"&&chrome.runtime)chrome.runtime.sendMessage({type:"CHROME_SYNC_ENABLE"});else if(typeof chrome!=="undefined"&&chrome.runtime)chrome.runtime.sendMessage({type:"CHROME_SYNC_DISABLE"});};
      var impBtn=syncPane.querySelector("#chromeImportBtn");if(impBtn)impBtn.onclick=async function(){if(typeof chrome!=="undefined"&&chrome.runtime){var res=await chrome.runtime.sendMessage({type:"CHROME_IMPORT"});toast("导入完成: +"+res.added+" / 跳过 "+res.skipped,"ok");renderAll();}};
      var expBtn=syncPane.querySelector("#chromeExportBtn");if(expBtn)expBtn.onclick=async function(){if(typeof chrome!=="undefined"&&chrome.runtime){var res=await chrome.runtime.sendMessage({type:"CHROME_EXPORT"});toast("导出完成: +"+res.added+" / 更新 "+res.updated,"ok");}};
    }
  }

  var origSyncPush=window.syncPush;
  window.syncPush=async function(){
    if(window.CryptoSync&&settings.sync.e2eEnabled){
      var password=prompt("输入加密密码:");if(!password)return;
      try{var enc=await CryptoSync.encryptDB(DB,password,Date.now());var base=(settings.sync.nas||{}).url;if(!base)throw new Error("NAS 地址未配置");var h={"Content-Type":"application/json"};if(settings.sync.nas.apiKey)h.Authorization="Bearer "+settings.sync.nas.apiKey;var res=await fetch(base.replace(/\/+$/,"")+"/api/sync/encrypted",{method:"PUT",headers:h,body:JSON.stringify(enc)});if(!res.ok)throw new Error("HTTP "+res.status);settings.sync.lastPush=Date.now();persistSettings();updateSyncPill();toast("已加密推送","ok");}catch(e){toast("加密推送失败: "+e.message,"err");}
    }else{return origSyncPush();}
  };
  var origSyncPull=window.syncPull;
  window.syncPull=async function(){
    if(window.CryptoSync&&settings.sync.e2eEnabled){
      var password=prompt("输入解密密码:");if(!password)return 0;
      try{var base=(settings.sync.nas||{}).url;if(!base)throw new Error("NAS 地址未配置");var h={};if(settings.sync.nas.apiKey)h.Authorization="Bearer "+settings.sync.nas.apiKey;var res=await fetch(base.replace(/\/+$/,"")+"/api/sync/encrypted",{headers:h});if(!res.ok)throw new Error("HTTP "+res.status);var enc=await res.json();var decrypted=await CryptoSync.decryptDB(enc,password);if(totalBookmarks()>0||totalFolders()>0)takeSnapshot("远程加密拉取前快照");DB=Object.assign(emptyDB(),decrypted.db);settings.sync.lastPull=Date.now();persistSettings();updateSyncPill();renderAll();toast("已加密拉取 "+totalBookmarks()+" 条书签","ok");return totalBookmarks();}catch(e){toast("加密拉取失败: "+e.message,"err");return 0;}
    }else{return origSyncPull();}
  };

  var origOpenSettings=window.openSettings;
  window.openSettings=function(){origOpenSettings();setTimeout(addSettingsSections,50);};
  var origCollectSettings=window.collectSettings;
  window.collectSettings=function(){if(origCollectSettings)origCollectSettings();
    var lp=document.querySelector("#setLocalProxy");if(lp){settings.content=settings.content||{};settings.content.localProxyUrl=lp.value.trim();}
    var cp=document.querySelector("#setCorsProxy");if(cp){settings.content=settings.content||{};settings.content.corsProxy=cp.value.trim();}
    var llmUrl=document.querySelector("#setLlmUrl");if(llmUrl){settings.llm=settings.llm||{};settings.llm.apiUrl=llmUrl.value.trim();}
    var llmKey=document.querySelector("#setLlmKey");if(llmKey){settings.llm=settings.llm||{};settings.llm.directApiKey=llmKey.value;}
    var llmModel=document.querySelector("#setLlmModel");if(llmModel){settings.llm=settings.llm||{};settings.llm.model=llmModel.value.trim()||"gpt-4o-mini";}
    var e2e=document.querySelector("#setE2eEncrypt");if(e2e){settings.sync=settings.sync||{};settings.sync.e2eEnabled=e2e.checked;}
  };
  if(window.VersionControl){var origTouch=window.touch;window.touch=function(){origTouch();VersionControl.scheduleAutoCommit(DB,3000);};}
  if(settings.ui&&settings.ui.keyboardNav&&window.KeyboardNav){KeyboardNav.init();}
  console.log("[Star Reader Extensions] v3.0.0 loaded");

  /* ===== New Feature UI Hooks ===== */
  function renderRatingStars(bmId, container) {
    if (!window.TagManager) return;
    TagManager.renderRatingStars(bmId, container);
  }
  (function() {
    setInterval(function() {
      if (_readerStartTime && _readerBmId && window.ReadingStats) {
        var elapsed = Math.floor((Date.now() - _readerStartTime) / 1000);
        if (elapsed > 5) {
          ReadingStats.trackReadingTime(_readerBmId, elapsed);
          _readerStartTime = Date.now();
        }
      }
    }, 5000);
  })();
  function updateTagCount() {
    var el = document.getElementById("tagCount");
    if (el && window.TagManager) el.textContent = TagManager.getAllTags(DB).length;
  }
  function updateReadingListCount() {
    var el = document.getElementById("readingListCount");
    if (el && window.ReadingList) el.textContent = ReadingList.getReadingList(DB).length;
  }
  function updateRssUnreadCount() {
    var el = document.getElementById("rssUnreadCount");
    if (el && window.RssReader) {
      RssReader.getFeeds().then(function(feeds) {
        var unread = feeds.reduce(function(s, f) { return s + (f.unreadCount || 0); }, 0);
        el.textContent = unread > 0 ? unread : '';
      });
    }
  }


  /* ===== View Helper Functions (for inline onclick) ===== */
  function openTagManagerView(){closeCmdPalette();$("#tagManagerView").classList.remove("hidden");if(window.TagManager)TagManager.render(DB,"tagManagerContent");}
  function closeTagManagerView(){$("#tagManagerView").classList.add("hidden");}
  function openReadingListView(){closeCmdPalette();$("#readingListView").classList.remove("hidden");if(window.ReadingList)ReadingList.render(DB,"readingListContent");}
  function closeReadingListView(){$("#readingListView").classList.add("hidden");}
  function openTimelineView(){closeCmdPalette();$("#timelineView").classList.remove("hidden");renderTimelineView("month");}
  function closeTimelineView(){$("#timelineView").classList.add("hidden");}
  function renderTimelineView(mode){
    var c=document.getElementById("timelineContent");if(!c)return;
    var months={},bms=Object.values(DB.bookmarks);
    bms.forEach(function(b){
      var d=new Date(b.createdAt);
      var key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
      (months[key]=months[key]||[]).push(b);
    });
    var keys=Object.keys(months).sort().reverse();
    if(mode==="day"){
      var days={};
      bms.forEach(function(b){
        var d=new Date(b.createdAt);
        var key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
        (days[key]=days[key]||[]).push(b);
      });
      keys=Object.keys(days).sort().reverse();
      c.innerHTML=keys.slice(0,60).map(function(k){
        return '<div style="margin-bottom:18px;"><div style="font-weight:600;color:var(--ink2);margin-bottom:6px;">'+k+'</div>'+
          days[k].map(function(b){return '<div style="padding:4px 0;border-bottom:1px solid var(--line);font-size:13px;">'+esc(b.title||b.url)+'</div>';}).join('')+'</div>';
      }).join('')||'<div style="color:var(--ink3);">暂无数据</div>';
    } else {
      c.innerHTML=keys.map(function(k){
        return '<div style="margin-bottom:18px;"><div style="font-weight:600;color:var(--ink2);margin-bottom:6px;">'+k+' ('+months[k].length+')</div>'+
          months[k].map(function(b){return '<div style="padding:3px 0;font-size:13px;color:var(--ink3);">• '+esc(b.title||b.url)+'</div>';}).join('')+'</div>';
      }).join('')||'<div style="color:var(--ink3);">暂无数据</div>';
    }
    var seg=$("#timelineView .seg");if(seg)seg.querySelectorAll("button").forEach(function(b){b.classList.toggle("active",b.dataset.timelineMode===mode);});
  }

  /* ===== Expose functions for inline onclick ===== */
  try{window.closeAllViews=closeAllViews;}catch(e){console.warn("[SR] closeAllViews not defined");}
  try{window.openOcrModal=openOcrModal;}catch(e){console.warn("[SR] openOcrModal not defined");}
  try{window.openGraphView=openGraphView;}catch(e){console.warn("[SR] openGraphView not defined");}
  try{window.closeGraphView=closeGraphView;}catch(e){console.warn("[SR] closeGraphView not defined");}
  try{window.refreshGraph=refreshGraph;}catch(e){console.warn("[SR] refreshGraph not defined");}
  try{window.openRssView=openRssView;}catch(e){console.warn("[SR] openRssView not defined");}
  try{window.openRssAdd=openRssAdd;}catch(e){console.warn("[SR] openRssAdd not defined");}
  try{window.openDashboard=openDashboard;}catch(e){console.warn("[SR] openDashboard not defined");}
  try{window.closeDashboard=closeDashboard;}catch(e){console.warn("[SR] closeDashboard not defined");}
  try{window.refreshDashboard=refreshDashboard;}catch(e){console.warn("[SR] refreshDashboard not defined");}
  try{window.openVersionHistory=openVersionHistory;}catch(e){console.warn("[SR] openVersionHistory not defined");}
  try{window.closeVersionHistory=closeVersionHistory;}catch(e){console.warn("[SR] closeVersionHistory not defined");}
  try{window.openCommitDialog=openCommitDialog;}catch(e){console.warn("[SR] openCommitDialog not defined");}
  try{window.openReaderList=openReaderList;}catch(e){console.warn("[SR] openReaderList not defined");}
  try{window.closeReaderView=closeReaderView;}catch(e){console.warn("[SR] closeReaderView not defined");}
  try{window.readerFetchContent=readerFetchContent;}catch(e){console.warn("[SR] readerFetchContent not defined");}
  try{window.readerToggleRead=readerToggleRead;}catch(e){console.warn("[SR] readerToggleRead not defined");}
  try{window.readerSummarize=readerSummarize;}catch(e){console.warn("[SR] readerSummarize not defined");}
  try{window.openTagManagerView=openTagManagerView;}catch(e){console.warn("[SR] openTagManagerView not defined");}
  try{window.closeTagManagerView=closeTagManagerView;}catch(e){console.warn("[SR] closeTagManagerView not defined");}
  try{window.openReadingListView=openReadingListView;}catch(e){console.warn("[SR] openReadingListView not defined");}
  try{window.closeReadingListView=closeReadingListView;}catch(e){console.warn("[SR] closeReadingListView not defined");}
  try{window.openTimelineView=openTimelineView;}catch(e){console.warn("[SR] openTimelineView not defined");}
  try{window.closeTimelineView=closeTimelineView;}catch(e){console.warn("[SR] closeTimelineView not defined");}
  try{window.renderTimelineView=renderTimelineView;}catch(e){console.warn("[SR] renderTimelineView not defined");}
  try{window.renderRatingStars=renderRatingStars;}catch(e){console.warn("[SR] renderRatingStars not defined");}
  try{window.updateTagCount=updateTagCount;}catch(e){console.warn("[SR] updateTagCount not defined");}
  try{window.updateReadingListCount=updateReadingListCount;}catch(e){console.warn("[SR] updateReadingListCount not defined");}
  try{window.updateRssUnreadCount=updateRssUnreadCount;}catch(e){console.warn("[SR] updateRssUnreadCount not defined");}


  /* ===== Extension toolbar buttons (deferred) ===== */
  if($('#btnOcr')) $('#btnOcr').onclick=openOcrModal;
  if($('#btnOpenReader')) $('#btnOpenReader').onclick=function(){ openReaderList(); };
  if($('#btnOpenGraph')) $('#btnOpenGraph').onclick=openGraphView;
  if($('#btnOpenRss')) $('#btnOpenRss').onclick=openRssView;
  if($('#btnOpenDashboard')) $('#btnOpenDashboard').onclick=openDashboard;
})();
