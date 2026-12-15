/* Shared helpers for the student page and the teacher page */
(function(G){
'use strict';
function h(tag, attrs){
  var el=document.createElement(tag);
  if(attrs){for(var k in attrs){var v=attrs[k];if(v==null||v===false)continue;
    if(k==='class')el.className=v;else if(k==='style')el.style.cssText=v;
    else if(k.slice(0,2)==='on')el.addEventListener(k.slice(2),v);
    else if(k==='value'||k==='checked'||k==='disabled'||k==='selected')el[k]=v;
    else el.setAttribute(k,v===true?'':v);}}
  (function add(list){list.forEach(function(c){if(c==null||c===false)return;if(Array.isArray(c))add(c);else el.appendChild(typeof c==='object'?c:document.createTextNode(String(c)));});})([].slice.call(arguments,2));
  return el;
}
var U={h:h,
  app:function(){return document.getElementById('app');},
  uid:function(){return Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-5);},
  letter:function(i){return String.fromCharCode(65+i);},
  clock:function(t){return t?new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'—';},
  fmtLeft:function(ms){ms=Math.max(0,ms);var s=Math.floor(ms/1000),hh=Math.floor(s/3600),mm=Math.floor(s%3600/60),ss=s%60;function p(n){return(n<10?'0':'')+n;}return(hh?hh+':'+p(mm):mm)+':'+p(ss);},
  safeName:function(s){return String(s||'').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,60)||'exam';},
  store:function(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}},
  fetchStore:function(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):null;}catch(e){return null;}},
  download:function(name,text,mime){var blob=new Blob([text],{type:mime||'application/octet-stream'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},3000);},
  closeOverlays:function(){[].slice.call(document.querySelectorAll('.overlay')).forEach(function(o){o.remove();});},
  openModal:function(build,opts){opts=opts||{};var box=h('div',{class:'modal'+(opts.wide?' wide':'')});var ov=h('div',{class:'overlay'+(opts.solid?' solid':'')},box);document.body.appendChild(ov);function close(){ov.remove();}build(box,close);return close;},
  alertBox:function(title,text){U.openModal(function(b,c){b.appendChild(h('h2',null,title));if(text)b.appendChild(h('p',null,text));b.appendChild(h('div',{class:'row'},h('button',{class:'btn primary',onclick:c},'OK')));});},
  field:function(label,control,hint){return h('label',{class:'field'},h('span',{class:'lbl'},label),control,hint?h('span',{class:'hint'},hint):null);},
  pickFile:function(accept,multiple,cb){var i=h('input',{type:'file',accept:accept,style:'display:none'});if(multiple)i.multiple=true;i.addEventListener('change',function(){cb([].slice.call(i.files));i.remove();});document.body.appendChild(i);i.click();},
  shrinkImage:function(file,cb){var r=new FileReader();r.onload=function(){var img=new Image();img.onload=function(){var max=1000;var sc=Math.min(1,max/img.width);if(sc===1&&r.result.length<250000){cb(r.result);return;}var c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',0.85));};img.src=r.result;};r.readAsDataURL(file);},
  answerText:function(q,a){if(q.type==='sa')return(a&&String(a).trim())?String(a):'— no answer —';if(a==null||a==='')return'— no answer —';return U.letter(a)+'. '+(q.options[a]||((q.optImages&&q.optImages[a])?'(picture)':''));},
  serverUrl:function(){var u=(G.EXAM_SERVER||'').trim();if(!u){try{u=new URLSearchParams(location.search).get('server')||'';}catch(e){}}if(!u)u=U.fetchStore('examServerUrl')||'';return u;},
  offset:0,
  now:function(){return Date.now()+U.offset;},
  /* Calls the Google Apps Script server. Server errors have err.server=true; network problems do not. */
  api:function(action,data,url,opts){
    url=url||U.serverUrl();
    if(!url)return Promise.reject(Object.assign(new Error('The exam server address is not set up yet.'),{server:true}));
    var body=Object.assign({action:action},data||{});
    var ctl=typeof AbortController!=='undefined'?new AbortController():null;
    var t=setTimeout(function(){if(ctl)ctl.abort();},30000);
    return fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),signal:ctl?ctl.signal:undefined,redirect:'follow',keepalive:!!(opts&&opts.keepalive)})
      .then(function(r){return r.json();})
      .then(function(j){clearTimeout(t);if(j&&j.now)U.offset=j.now-Date.now();
        if(!j||!j.ok){var e=new Error((j&&j.error)||'Server error');e.server=!(j&&j.busy);throw e;}return j;},
        function(err){clearTimeout(t);if(err&&err.server)throw err;var e=new Error('Cannot reach the exam server. Check the internet connection.');e.network=true;throw e;});
  }
};
/* ---------------- Graph paper: editor (students) and viewer (teacher) ----------------
   Data: {v:1, items:[ {t:'pen',c,p:[x,y,...]}, {t:'line',c,a:[x1,y1,x2,y2]}, {t:'pt',c,x,y},
                       {t:'bar',c,x1,y1,x2,y2}, {t:'txt',c,x,y,s} ]}   in a 1000 x 700 space */
var GW=1000,GH=700,GSTEP=25,GCOL=['#111827','#1d4ed8','#c62828','#15803d'],GNAME=['Black','Blue','Red','Green'],NS='http://www.w3.org/2000/svg';
var AX={x0:100,y0:600,x1:960,y1:40};   // where the axes are drawn (the origin sits on a grid line)
/* axis numbers and titles: the teacher's settings (cfg) win; otherwise what the student typed (data.ax) */
function axisSpec(cfg,ax){cfg=cfg||{};ax=ax||{};var num=function(v){return v===''||v==null||!isFinite(+v)?null:+v;};
  var t={xs:num(cfg.xStart),xd:num(cfg.xStep),ys:num(cfg.yStart),yd:num(cfg.yStep)},st={xs:num(ax.xs),xd:num(ax.xd),ys:num(ax.ys),yd:num(ax.yd)};
  var tx=t.xs!=null&&t.xd,ty=t.ys!=null&&t.yd,ev=+(cfg.ev||ax.ev||4)||4;
  return{xl:cfg.xLabel||ax.xl||'',yl:cfg.yLabel||ax.yl||'',xs:tx?t.xs:st.xs,xd:tx?t.xd:st.xd,ys:ty?t.ys:st.ys,yd:ty?t.yd:st.yd,ev:Math.max(1,Math.min(8,ev)),
    lockX:!!tx,lockY:!!ty,lockXL:!!cfg.xLabel,lockYL:!!cfg.yLabel,lockEv:!!(cfg.ev&&(tx||ty))};}
function nfmt(v){v=Math.round(v*1e6)/1e6;return String(v);}
/* value of a point on the graph, or null if that axis has no numbers */
function axisVal(A,px,py){var st=A.ev*GSTEP;return{x:A.xs!=null&&A.xd?A.xs+(px-AX.x0)/st*A.xd:null,y:A.ys!=null&&A.yd?A.ys+(AX.y0-py)/st*A.yd:null};}
function drawAxes(svg,data){var g=svg._ax;if(!g)return;while(g.firstChild)g.removeChild(g.firstChild);var cfg=svg._cfg||{};if(!cfg.axes)return;
  var A=axisSpec(cfg,data&&data.ax),st=A.ev*GSTEP,k;
  if(A.xs!=null&&A.xd)for(k=0;AX.x0+k*st<=AX.x1-20;k++){var x=AX.x0+k*st;g.appendChild(sv('line',{x1:x,y1:AX.y0,x2:x,y2:AX.y0+9,stroke:'#111827','stroke-width':2.5}));
    g.appendChild(sv('text',{x:x,y:AX.y0+32,'text-anchor':'middle','font-size':20,fill:'#111827'},nfmt(A.xs+k*A.xd)));}
  if(A.ys!=null&&A.yd)for(k=0;AX.y0-k*st>=AX.y1+20;k++){var y=AX.y0-k*st;g.appendChild(sv('line',{x1:AX.x0-9,y1:y,x2:AX.x0,y2:y,stroke:'#111827','stroke-width':2.5}));
    g.appendChild(sv('text',{x:AX.x0-14,y:y+7,'text-anchor':'end','font-size':20,fill:'#111827'},nfmt(A.ys+k*A.yd)));}
  if(A.xl)g.appendChild(sv('text',{x:(AX.x0+AX.x1)/2,y:GH-18,'text-anchor':'middle','font-size':24,'font-weight':700,fill:'#111827'},A.xl));
  if(A.yl)g.appendChild(sv('text',{x:0,y:0,transform:'translate(28 '+((AX.y0+AX.y1)/2)+') rotate(-90)','text-anchor':'middle','font-size':24,'font-weight':700,fill:'#111827'},A.yl));}
/* the graph settings of an FRQ part, for drawing */
U.gcfg=function(p){p=p||{};return{axes:p.axes!==false,xLabel:p.xLabel||'',yLabel:p.yLabel||'',xStart:p.xStart,xStep:p.xStep,yStart:p.yStart,yStep:p.yStep,ev:p.ev};};
U.axisSpec=axisSpec;U.axisVal=axisVal;
function sv(tag,attrs,text){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;return e;}
function gnum(v,d){v=+v;return isFinite(v)?v:(d||0);}
function graphBase(cfg){
  var svg=sv('svg',{viewBox:'0 0 '+GW+' '+GH,class:'gsvg'});
  svg.appendChild(sv('rect',{x:0,y:0,width:GW,height:GH,fill:'#fff'}));
  var g=sv('g',{});
  for(var x=0;x<=GW;x+=GSTEP)g.appendChild(sv('line',{x1:x,y1:0,x2:x,y2:GH,stroke:x%100===0?'#bcd0e0':'#e4edf4','stroke-width':x%100===0?1.4:1}));
  for(var y=0;y<=GH;y+=GSTEP)g.appendChild(sv('line',{x1:0,y1:y,x2:GW,y2:y,stroke:(GH-y)%100===0?'#bcd0e0':'#e4edf4','stroke-width':(GH-y)%100===0?1.4:1}));
  svg.appendChild(g);
  if(cfg&&cfg.axes){var a=sv('g',{stroke:'#111827','stroke-width':3,fill:'none'});
    a.appendChild(sv('line',{x1:AX.x0,y1:AX.y0,x2:AX.x1,y2:AX.y0}));a.appendChild(sv('line',{x1:AX.x0,y1:AX.y0,x2:AX.x0,y2:AX.y1}));
    a.appendChild(sv('path',{d:'M'+(AX.x1-14)+' '+(AX.y0-8)+' L'+AX.x1+' '+AX.y0+' L'+(AX.x1-14)+' '+(AX.y0+8)}));
    a.appendChild(sv('path',{d:'M'+(AX.x0-8)+' '+(AX.y1+14)+' L'+AX.x0+' '+AX.y1+' L'+(AX.x0+8)+' '+(AX.y1+14)}));svg.appendChild(a);
}
  svg._cfg=cfg||{};var ax=sv('g',{});svg.appendChild(ax);svg._ax=ax;
  var items=sv('g',{});svg.appendChild(items);svg._items=items;return svg;
}
function drawItem(it,i){var c=GCOL[it.c|0]||GCOL[0],e;
  if(it.t==='pen'){var p=it.p||[],d='';for(var k=0;k+1<p.length;k+=2)d+=(k?' L':'M')+gnum(p[k])+' '+gnum(p[k+1]);e=sv('path',{d:d,stroke:c,'stroke-width':4,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});}
  else if(it.t==='line'){var a=it.a||[];e=sv('line',{x1:gnum(a[0]),y1:gnum(a[1]),x2:gnum(a[2]),y2:gnum(a[3]),stroke:c,'stroke-width':4,'stroke-linecap':'round'});}
  else if(it.t==='pt'){e=sv('circle',{cx:gnum(it.x),cy:gnum(it.y),r:8,fill:c});}
  else if(it.t==='bar'){var x=Math.min(gnum(it.x1),gnum(it.x2)),y=Math.min(gnum(it.y1),gnum(it.y2));e=sv('rect',{x:x,y:y,width:Math.abs(gnum(it.x2)-gnum(it.x1)),height:Math.abs(gnum(it.y2)-gnum(it.y1)),fill:c,'fill-opacity':.28,stroke:c,'stroke-width':3});}
  else if(it.t==='txt'){e=sv('text',{x:gnum(it.x),y:gnum(it.y),'font-size':24,'font-weight':600,fill:c},String(it.s||'').slice(0,80));}
  if(e&&i!=null)e.setAttribute('data-i',i);return e;}
function drawAll(svg,data){drawAxes(svg,data);var g=svg._items;while(g.firstChild)g.removeChild(g.firstChild);((data&&data.items)||[]).forEach(function(it,i){var e=drawItem(it,i);if(e)g.appendChild(e);});}
/* read-only picture (teacher's grading view) */
U.graphView=function(data,cfg){var s=graphBase(cfg);drawAll(s,data);var w=h('div',{class:'gview'});w.appendChild(s);return w;};
function segDist(px,py,x1,y1,x2,y2){var dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l)):0;var X=x1+t*dx-px,Y=y1+t*dy-py;return Math.sqrt(X*X+Y*Y);}
function itemDist(it,x,y){
  if(it.t==='pt')return Math.hypot(it.x-x,it.y-y)-8;
  if(it.t==='line')return segDist(x,y,it.a[0],it.a[1],it.a[2],it.a[3]);
  if(it.t==='pen'){var m=1e9,p=it.p;for(var k=0;k+3<p.length;k+=2)m=Math.min(m,segDist(x,y,p[k],p[k+1],p[k+2],p[k+3]));if(p.length===2)m=Math.hypot(p[0]-x,p[1]-y);return m;}
  if(it.t==='bar'){var x1=Math.min(it.x1,it.x2),x2=Math.max(it.x1,it.x2),y1=Math.min(it.y1,it.y2),y2=Math.max(it.y1,it.y2);if(x>=x1&&x<=x2&&y>=y1&&y<=y2)return 0;return Math.hypot(Math.max(x1-x,0,x-x2),Math.max(y1-y,0,y-y2));}
  if(it.t==='txt'){var w=String(it.s).length*13;if(x>=it.x-4&&x<=it.x+w&&y>=it.y-26&&y<=it.y+6)return 0;return 1e9;}
  return 1e9;}
/* editor: U.graphEditor({data, axes, xLabel, yLabel, onChange}) returns an element */
U.graphEditor=function(opt){
  var data={v:1,items:((opt.data&&opt.data.items)||[]).slice(),ax:Object.assign({},(opt.data&&opt.data.ax)||{})},hist=[],axOpen=false,tool='pt',color=0,snap=true,cur=null,drag=null,clearArmed=false;
  var svg=graphBase(opt),box=h('div',{class:'gbox'});box.appendChild(svg);
  var TOOLS=[['pt','● Point'],['line','╱ Line'],['bar','▮ Bar'],['pen','✎ Draw'],['txt','T Label'],['erase','⌫ Eraser']];
  var bar=h('div',{class:'gbar'});
  function btns(){bar.innerHTML='';
    TOOLS.forEach(function(t){bar.appendChild(h('button',{type:'button',class:'gbtn'+(tool===t[0]?' on':''),onclick:function(){tool=t[0];closeTxt();btns();}},t[1]));});
    bar.appendChild(h('span',{class:'gsep'}));
    GCOL.forEach(function(c,i){bar.appendChild(h('button',{type:'button',class:'gcol'+(color===i?' on':''),title:GNAME[i],'aria-label':GNAME[i],style:'background:'+c,onclick:function(){color=i;btns();}}));});
    bar.appendChild(h('span',{class:'gsep'}));
    if(opt.axes)bar.appendChild(h('button',{type:'button',class:'gbtn'+(axOpen?' on':''),title:'Add numbers and titles to the x- and y-axis',onclick:function(){axOpen=!axOpen;closeTxt();btns();axPanel();}},'🔢 Axes'));
    bar.appendChild(h('label',{class:'gsnap'},h('input',{type:'checkbox',checked:snap,onchange:function(e){snap=e.target.checked;}}),'Snap to grid'));
    bar.appendChild(h('button',{type:'button',class:'gbtn',disabled:!hist.length,onclick:undo},'↶ Undo'));
    bar.appendChild(h('button',{type:'button',class:'gbtn'+(clearArmed?' danger':''),disabled:!data.items.length,onclick:function(){if(!clearArmed){clearArmed=true;btns();setTimeout(function(){clearArmed=false;btns();},3000);return;}clearArmed=false;push();data.items=[];changed();}},clearArmed?'Click again to clear all':'Clear'));
    hint.textContent={pt:'Click to place a data point.',line:'Drag to draw a straight line (connect points, axes, tick marks).',bar:'Drag from the x-axis up to draw a bar.',pen:'Drag to draw freely (curves, arrows).',txt:'Click where the label goes, type it, press Enter (axis titles, units, numbers, key).',erase:'Click on anything to remove it.'}[tool];}
  var hint=h('div',{class:'ghint'});
  function push(){hist.push(JSON.stringify(data.items));if(hist.length>60)hist.shift();}
  function undo(){if(!hist.length)return;data.items=JSON.parse(hist.pop());changed();}
  function axHas(){var a=data.ax;return !!(a&&(a.xl||a.yl||a.xs!==''&&a.xs!=null||a.xd||a.ys!==''&&a.ys!=null||a.yd));}
  function out(){var o={v:1,items:data.items};if(axHas())o.ax=data.ax;return (data.items.length||axHas())?o:null;}
  function changed(){drawAll(svg,data);btns();if(opt.onChange)opt.onChange(out());}
  /* axis numbers and titles typed by the student */
  var axBox=h('div',{class:'gaxpanel',style:'display:none'});
  function axPanel(){axBox.style.display=axOpen?'':'none';if(!axOpen)return;axBox.innerHTML='';var A=axisSpec(opt,data.ax),a=data.ax;
    var t;function set(k,v){a[k]=v;clearTimeout(t);drawAll(svg,data);t=setTimeout(function(){if(opt.onChange)opt.onChange(out());},400);}
    function inp(k,ph,w,lock,val,isNum){return lock?h('b',{class:'gaxfixed'},val===''||val==null?'—':String(val)):h('input',{type:isNum?'text':'text',inputmode:isNum?'decimal':null,dir:'auto',class:'gaxin',style:'width:'+w+'px',maxlength:isNum?'10':'50',placeholder:ph,value:a[k]==null?'':String(a[k]),
      oninput:function(e){var v=e.target.value;if(isNum){v=v.replace(',','.').replace(/[^0-9.\-eE]/g,'');}set(k,v);}});}
    function line(name,L,S,D,lockL,lockN,vl,vs,vd){return h('div',{class:'gaxrow'},h('b',{class:'gaxname'},name),
      h('label',null,'Title ',inp(L,name==='x-axis'?'e.g. Temperature (°C)':'e.g. Rate (bubbles/min)',230,lockL,vl,false)),
      h('label',null,'Start at ',inp(S,'0',70,lockN,vs,true)),h('label',null,'Count by ',inp(D,'e.g. 10',80,lockN,vd,true)));}
    axBox.appendChild(line('x-axis','xl','xs','xd',A.lockXL,A.lockX,A.xl,A.xs,A.xd));
    axBox.appendChild(line('y-axis','yl','ys','yd',A.lockYL,A.lockY,A.yl,A.ys,A.yd));
    var evSel=h('select',{class:'gaxin',disabled:A.lockEv||null,onchange:function(e){set('ev',+e.target.value);}},[1,2,4,5].map(function(n){return h('option',{value:String(n)},n+' small square'+(n>1?'s':''));}));evSel.value=String(A.ev);
    axBox.appendChild(h('div',{class:'gaxrow'},h('b',{class:'gaxname'},''),h('label',null,'One number every ',evSel),h('span',{class:'small muted'},'Numbers go on the grid lines along each axis. Leave a box empty to remove it.')));}
  var readout=h('div',{class:'greadout'});
  function showVal(p){var A=axisSpec(opt,data.ax),q=snap?S(p):p,v=axisVal(A,q.x,q.y);if(!opt.axes||(v.x==null&&v.y==null)){readout.textContent='';return;}
    readout.textContent=(v.x!=null?'x = '+nfmt(Math.round(v.x*1000)/1000):'')+(v.x!=null&&v.y!=null?'   ':'')+(v.y!=null?'y = '+nfmt(Math.round(v.y*1000)/1000):'');}
  svg.addEventListener('pointerleave',function(){readout.textContent='';});
  function P(e){var r=svg.getBoundingClientRect();var x=(e.clientX-r.left)/r.width*GW,y=(e.clientY-r.top)/r.height*GH;x=Math.max(0,Math.min(GW,x));y=Math.max(0,Math.min(GH,y));return{x:Math.round(x),y:Math.round(y)};}
  function S(p){return snap?{x:Math.round(p.x/GSTEP)*GSTEP,y:Math.round(p.y/GSTEP)*GSTEP}:p;}
  var txtBox=null;
  function closeTxt(commit){if(!txtBox)return;var b=txtBox;txtBox=null;var v=b.inp.value.trim();b.el.remove();if(commit!==false&&v){push();data.items.push({t:'txt',c:color,x:b.x,y:b.y,s:v.slice(0,80)});changed();}}
  function openTxt(p){closeTxt();var inp=h('input',{type:'text',maxlength:'80',class:'gtxt',placeholder:'Type label…',dir:'auto'});
    var el=h('div',{class:'gtxtwrap',style:'left:'+(p.x/GW*100)+'%;top:'+(p.y/GH*100)+'%'},inp);box.appendChild(el);txtBox={el:el,inp:inp,x:p.x,y:p.y};
    inp.addEventListener('keydown',function(e){e.stopPropagation();if(e.key==='Enter'){e.preventDefault();closeTxt(true);}if(e.key==='Escape'){e.preventDefault();closeTxt(false);}});
    inp.addEventListener('blur',function(){setTimeout(function(){closeTxt(true);},0);});inp.focus();setTimeout(function(){if(document.activeElement!==inp&&txtBox&&txtBox.inp===inp)inp.focus();},0);}
  function eraseAt(p){var best=-1,bd=18;data.items.forEach(function(it,i){var d=itemDist(it,p.x,p.y);if(d<bd){bd=d;best=i;}});if(best>=0){push();data.items.splice(best,1);changed();return true;}return false;}
  svg.addEventListener('pointerdown',function(e){if(e.button>0)return;e.preventDefault();var p=P(e);
    if(tool==='txt'){openTxt(p);return;}
    if(tool==='erase'){eraseAt(p);drag={t:'erase'};svg.setPointerCapture(e.pointerId);return;}
    if(tool==='pt'){var q=S(p);push();data.items.push({t:'pt',c:color,x:q.x,y:q.y});changed();return;}
    svg.setPointerCapture(e.pointerId);
    if(tool==='pen'){drag={t:'pen',c:color,p:[p.x,p.y]};}
    else{var q2=S(p);drag=tool==='line'?{t:'line',c:color,a:[q2.x,q2.y,q2.x,q2.y]}:{t:'bar',c:color,x1:q2.x,y1:q2.y,x2:q2.x,y2:q2.y};}
    cur=drawItem(drag);svg._items.appendChild(cur);});
  svg.addEventListener('pointermove',function(e){var p=P(e);showVal(p);if(!drag)return;
    if(drag.t==='erase'){eraseAt(p);return;}
    if(drag.t==='pen'){var n=drag.p.length;if(Math.hypot(p.x-drag.p[n-2],p.y-drag.p[n-1])>=5&&n<800)drag.p.push(p.x,p.y);}
    else{var q=S(p);if(drag.t==='line'){drag.a[2]=q.x;drag.a[3]=q.y;}else{drag.x2=q.x;drag.y2=q.y;}}
    var ne=drawItem(drag);svg._items.replaceChild(ne,cur);cur=ne;});
  function up(){if(!drag)return;var d=drag;drag=null;if(cur){cur.remove();cur=null;}
    if(d.t==='erase')return;
    var ok=d.t==='pen'?d.p.length>=4:d.t==='line'?Math.hypot(d.a[2]-d.a[0],d.a[3]-d.a[1])>=8:(Math.abs(d.x2-d.x1)>=8&&Math.abs(d.y2-d.y1)>=8);
    if(ok){push();data.items.push(d);if(data.items.length>400)data.items.shift();changed();}}
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  drawAll(svg,data);btns();box.appendChild(readout);
  return h('div',{class:'gtool'},bar,axBox,hint,box);
};

/* ---------------- Cladogram builder ----------------
   Data: {v:1, kind:'clado', n, names:{leafId:name}, kids:{cladeId:[childIds]}, top:[ids], traits:{id:[text]}}
   A trait on id = a shared derived character on the branch leading to id (drawn as a hash mark). */
function cladoModel(d,taxa){
  var m={v:1,kind:'clado',n:0,names:{},kids:{},top:[],traits:{}};
  if(d&&d.kind==='clado'&&d.top){
    Object.keys(d.names||{}).forEach(function(k){m.names[k]=String(d.names[k]).slice(0,40);});
    Object.keys(d.kids||{}).forEach(function(k){m.kids[k]=(d.kids[k]||[]).slice();});
    Object.keys(d.traits||{}).forEach(function(k){m.traits[k]=(d.traits[k]||[]).map(function(t){return String(t).slice(0,60);});});
    m.top=d.top.slice();m.n=+d.n||200;
  }else{(taxa||[]).forEach(function(t,i){m.names['t'+i]=t;m.top.push('t'+i);});m.n=(taxa||[]).length;}
  return m;
}
function cladoSvg(m,sel){
  var order=[];function lv(id){if(m.kids[id])m.kids[id].forEach(lv);else order.push(id);}m.top.forEach(lv);
  var n=order.length,sp=n>1?Math.min(140,860/(n-1)):0,rot=sp<115,top=rot?170:80,x0=(1000-(n-1)*sp)/2,pos={},hits=[];
  order.forEach(function(id,i){pos[id]={x:x0+i*sp,y:top};});
  function place(id){if(!m.kids[id])return[pos[id].x,pos[id].x];var a=1e9,b=-1e9;m.kids[id].forEach(function(k){var r=place(k);a=Math.min(a,r[0]);b=Math.max(b,r[1]);});pos[id]={x:(a+b)/2,y:top+(b-a)/2};return[a,b];}
  m.top.forEach(place);
  var maxY=top;for(var k in pos)maxY=Math.max(maxY,pos[k].y);
  var H=Math.max(260,maxY+90),svg=sv('svg',{viewBox:'0 0 1000 '+H,class:'gsvg csvg'});
  svg.appendChild(sv('rect',{x:0,y:0,width:1000,height:H,fill:'#fff'}));
  var gE=sv('g',{}),gT=sv('g',{}),gL=sv('g',{});svg.appendChild(gE);svg.appendChild(gT);svg.appendChild(gL);
  function isSel(id){return sel&&sel.indexOf(id)>=0;}
  function edge(id,x1,y1,x2,y2){
    gE.appendChild(sv('line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:isSel(id)?'#0f6e5c':'#111827','stroke-width':isSel(id)?7:4,'stroke-linecap':'round'}));
    hits.push({id:id,x1:x1,y1:y1,x2:x2,y2:y2});
    var tr=m.traits[id]||[],len=Math.hypot(x2-x1,y2-y1)||1,ux=(x2-x1)/len,uy=(y2-y1)/len;
    tr.forEach(function(t,j){var f=(j+1)/(tr.length+1),px=x1+(x2-x1)*f,py=y1+(y2-y1)*f;
      gT.appendChild(sv('line',{x1:px-uy*13,y1:py+ux*13,x2:px+uy*13,y2:py-ux*13,stroke:'#c62828','stroke-width':4}));
      gT.appendChild(sv('text',{x:px+16,y:py+6,'font-size':17,'font-weight':700,fill:'#c62828'},t));});
  }
  function drawNode(id,p){
    if(p)edge(id,pos[p].x,pos[p].y,pos[id].x,pos[id].y);
    else edge(id,pos[id].x,pos[id].y+(m.kids[id]?50:60),pos[id].x,pos[id].y);
    if(m.kids[id])m.kids[id].forEach(function(c){drawNode(c,id);});
    else{var nm=m.names[id]||'?',x=pos[id].x,y=top-14;
      var t=sv('text',rot?{x:x,y:y,transform:'rotate(-40 '+x+' '+y+')','font-size':19,'font-weight':700,fill:isSel(id)?'#0f6e5c':'#111827'}:{x:x,y:y,'text-anchor':'middle','font-size':19,'font-weight':700,fill:isSel(id)?'#0f6e5c':'#111827'},nm);
      t.setAttribute('data-id',id);t.style.cursor='pointer';gL.appendChild(t);hits.push({id:id,x1:x,y1:top-30,x2:x,y2:top,label:!rot});}
  }
  m.top.forEach(function(id){drawNode(id,null);});
  if(!n)svg.appendChild(sv('text',{x:500,y:130,'text-anchor':'middle','font-size':20,fill:'#5d6878'},'Add the organisms (taxa) first.'));
  svg._hits=hits;svg._H=H;return svg;
}
U.cladoView=function(data){var w=h('div',{class:'gview'});w.appendChild(cladoSvg(cladoModel(data),null));return w;};
U.cladoEditor=function(opt){
  var fixed=!!(opt.taxa&&opt.taxa.length),m=cladoModel(opt.data,opt.taxa),sel=[],hist=[],svg=null;
  if(fixed&&!(opt.data&&opt.data.top))m=cladoModel(null,opt.taxa);
  var box=h('div',{class:'gbox'}),bar=h('div',{class:'gbar'}),panel=h('div',{class:'cpanel'}),msg=h('div',{class:'ghint',style:'color:var(--bad);min-height:1.2em'});
  var hint=h('div',{class:'ghint'},'Click names or branches to select them (selected = green). Select two or more, then press Join. Select one branch to add a shared trait. Click empty space to unselect.');
  function say(t){msg.textContent=t||'';}
  function parentOf(id){if(m.top.indexOf(id)>=0)return null;for(var k in m.kids)if(m.kids[k].indexOf(id)>=0)return k;return undefined;}
  function list(p){return p==null?m.top:m.kids[p];}
  function push(){hist.push(JSON.stringify(m));if(hist.length>80)hist.shift();}
  function out(){return m.top.length?JSON.parse(JSON.stringify(m)):null;}
  function changed(){say('');draw();tools();if(opt.onChange)opt.onChange(out());}
  function nameOf(id){if(!m.kids[id])return m.names[id];var c=0;(function f(x){if(m.kids[x])m.kids[x].forEach(f);else c++;})(id);return 'a group of '+c;}
  function join(){if(sel.length<2)return say('Select two or more names or groups first.');var p=parentOf(sel[0]);
    if(sel.some(function(s){return parentOf(s)!==p;}))return say('You can only join groups that hang from the same place.');
    var L=list(p);if(p!=null&&sel.length===L.length)return say('These are already one group.');
    push();var id='c'+(m.n++),kids=L.filter(function(x){return sel.indexOf(x)>=0;}),at=L.indexOf(kids[0]);
    for(var i=L.length-1;i>=0;i--)if(sel.indexOf(L[i])>=0)L.splice(i,1);L.splice(at,0,id);m.kids[id]=kids;sel=[id];changed();}
  function split(){if(sel.length!==1||!m.kids[sel[0]])return say('Select one group (click its branch) to split it.');
    push();var id=sel[0],L=list(parentOf(id));L.splice.apply(L,[L.indexOf(id),1].concat(m.kids[id]));delete m.kids[id];delete m.traits[id];sel=[];changed();}
  function move(d){if(sel.length!==1)return say('Select one name or group to move.');var L=list(parentOf(sel[0])),i=L.indexOf(sel[0]),j=i+d;
    if(j<0||j>=L.length)return;push();L[i]=L[j];L[j]=sel[0];changed();}
  function addTrait(t){t=String(t||'').trim();if(!t)return;if(sel.length!==1)return say('Select one branch first.');push();(m.traits[sel[0]]=m.traits[sel[0]]||[]).push(t.slice(0,60));changed();}
  function addTaxon(t){t=String(t||'').trim();if(!t)return;push();var id='t'+(m.n++);m.names[id]=t.slice(0,40);m.top.push(id);changed();}
  function delTaxon(){var id=sel[0];if(sel.length!==1||m.kids[id]||m.top.indexOf(id)<0)return say('Select one name that is not joined yet.');push();m.top.splice(m.top.indexOf(id),1);delete m.names[id];delete m.traits[id];sel=[];changed();}
  function reset(){push();var lv=[];(function f(ids){ids.forEach(function(x){if(m.kids[x])f(m.kids[x]);else lv.push(x);});})(m.top);m.kids={};m.traits={};m.top=lv;sel=[];changed();}
  function undo(){if(!hist.length)return;var o=JSON.parse(hist.pop());m.names=o.names;m.kids=o.kids;m.top=o.top;m.traits=o.traits;m.n=o.n;sel=[];changed();}
  function draw(){var s=cladoSvg(m,sel);if(svg)box.replaceChild(s,svg);else box.appendChild(s);svg=s;
    s.addEventListener('pointerdown',function(e){e.preventDefault();var r=s.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*1000,y=(e.clientY-r.top)/r.height*s._H,best=null,bd=24;
      var tid=e.target&&e.target.getAttribute&&e.target.getAttribute('data-id');if(tid){best=tid;bd=-1;}
      if(!tid)s._hits.forEach(function(hh){var d=hh.label?(Math.abs(x-hh.x1)<60&&y>hh.y1-40&&y<hh.y2+6?0:1e9):segDist(x,y,hh.x1,hh.y1,hh.x2,hh.y2);if(d<bd){bd=d;best=hh.id;}});
      if(best){var i=sel.indexOf(best);if(i>=0)sel.splice(i,1);else sel.push(best);}else sel=[];say('');draw();tools();});}
  function tools(){bar.innerHTML='';
    bar.appendChild(h('button',{type:'button',class:'gbtn on',disabled:sel.length<2,onclick:join},'⑂ Join selected'));
    bar.appendChild(h('button',{type:'button',class:'gbtn',disabled:!sel.length,onclick:function(){sel=[];say('');draw();tools();}},'Unselect'+(sel.length?' ('+sel.length+')':'')));
    bar.appendChild(h('button',{type:'button',class:'gbtn',onclick:split},'Split group'));
    bar.appendChild(h('button',{type:'button',class:'gbtn',title:'Move left',onclick:function(){move(-1);}},'◀ Move'));
    bar.appendChild(h('button',{type:'button',class:'gbtn',title:'Move right',onclick:function(){move(1);}},'Move ▶'));
    bar.appendChild(h('span',{class:'gsep'}));
    bar.appendChild(h('button',{type:'button',class:'gbtn',disabled:!hist.length,onclick:undo},'↶ Undo'));
    var rb=h('button',{type:'button',class:'gbtn',onclick:function(){if(!rb._a){rb._a=1;rb.textContent='Click again to start over';rb.className='gbtn danger';return;}reset();}},'Start over');bar.appendChild(rb);
    panel.innerHTML='';
    if(!fixed){var ti=h('input',{type:'text',dir:'auto',maxlength:'40',placeholder:'Organism name',style:'width:200px'});
      ti.addEventListener('keydown',function(e){e.stopPropagation();if(e.key==='Enter'){e.preventDefault();addTaxon(ti.value);}});
      panel.appendChild(h('div',{class:'row',style:'gap:8px;margin-bottom:8px'},h('b',{class:'small'},'Add organism:'),ti,h('button',{type:'button',class:'gbtn',onclick:function(){addTaxon(ti.value);}},'+ Add'),
        h('button',{type:'button',class:'gbtn',onclick:delTaxon},'Remove selected')));}
    if(sel.length===1){var id=sel[0],tr=m.traits[id]||[],inp=h('input',{type:'text',dir:'auto',maxlength:'60',placeholder:'e.g. jaws, four limbs, amniotic egg',style:'width:260px'});
      inp.addEventListener('keydown',function(e){e.stopPropagation();if(e.key==='Enter'){e.preventDefault();addTrait(inp.value);}});
      panel.appendChild(h('div',{class:'row',style:'gap:8px'},h('b',{class:'small'},'Shared trait on the branch to '+nameOf(id)+':'),inp,h('button',{type:'button',class:'gbtn',onclick:function(){addTrait(inp.value);}},'+ Add trait')));
      if(tr.length)panel.appendChild(h('div',{class:'row',style:'gap:6px;margin-top:6px'},tr.map(function(t,j){return h('span',{class:'ctrait'},t,h('button',{type:'button',title:'Remove',onclick:function(){push();tr.splice(j,1);if(!tr.length)delete m.traits[id];changed();}},'×'));})));
    }else if(sel.length>1)panel.appendChild(h('div',{class:'small muted'},sel.length+' selected. Press “Join selected” to make them one group (clade).'));
  }
  draw();tools();
  return h('div',{class:'gtool'},bar,hint,box,msg,panel);
};

/* ---------------- Scientific calculator (the AP Biology exam allows four-function or scientific) ---------------- */
function calcEval(s,ans){
  var i=0;
  function eat(c){if(s.substr(i,c.length)===c){i+=c.length;return true;}return false;}
  function num(){var m=/^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));if(!m)return null;i+=m[0].length;return parseFloat(m[0]);}
  function close(){eat(')');}
  function primary(){var n=num(),v;if(n!==null)return n;
    if(eat('π'))return Math.PI;if(eat('Ans'))return ans;
    if(eat('√('))return v=expr(),close(),Math.sqrt(v);
    if(eat('log('))return v=expr(),close(),Math.log10(v);
    if(eat('ln('))return v=expr(),close(),Math.log(v);
    if(eat('e^('))return v=expr(),close(),Math.exp(v);
    if(eat('('))return v=expr(),close(),v;
    if(eat('e'))return Math.E;
    throw new Error('syntax');}
  function post(){var v=primary();for(;;){if(eat('²'))v=v*v;else if(eat('%'))v=v/100;else return v;}}
  function power(){var b=post();return eat('^')?Math.pow(b,unary()):b;}
  function unary(){if(eat('−')||eat('-'))return -unary();if(eat('+'))return unary();return power();}
  function term(){var v=unary();for(;;){if(eat('×')||eat('*'))v*=unary();else if(eat('÷')||eat('/'))v/=unary();
    else if(i<s.length&&/[\d.(π√leA]/.test(s[i]))v*=unary();else return v;}}
  function expr(){var v=term();for(;;){if(eat('+'))v+=term();else if(eat('−')||eat('-'))v-=term();else return v;}}
  var v=expr();if(i<s.length||!isFinite(v))throw new Error('syntax');return v;
}
function calcFmt(v){var a=Math.abs(v);if(a!==0&&(a>=1e10||a<1e-6))return v.toExponential(6).replace(/\.?0+e/,'e');return String(+v.toPrecision(10));}
U.calcEval=calcEval;U.calcFmt=calcFmt;
function floatPanel(title,cls,body,onClose){
  var head=h('div',{class:'fphead'},h('b',null,title),h('span',{class:'spacer'}),h('button',{type:'button',class:'fpx',title:'Close','aria-label':'Close',onclick:function(){p.remove();if(onClose)onClose();}},'×'));
  var p=h('div',{class:'fpanel '+cls},head,body);
  var d=null;head.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;var r=p.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};head.setPointerCapture(e.pointerId);});
  head.addEventListener('pointermove',function(e){if(!d)return;var x=Math.max(0,Math.min(innerWidth-80,e.clientX-d.dx)),y=Math.max(0,Math.min(innerHeight-40,e.clientY-d.dy));p.style.left=x+'px';p.style.top=y+'px';p.style.right='auto';p.style.bottom='auto';});
  head.addEventListener('pointerup',function(){d=null;});
  return p;
}
U.calculator=function(onClose){
  var toks=[],ans=0,done=false,disp=h('div',{class:'cdisp',dir:'ltr'}),res=h('div',{class:'cres',dir:'ltr'});
  function show(){disp.textContent=toks.join('')||'0';}
  function press(k){
    if(k==='C'){toks=[];res.textContent='';done=false;return show();}
    if(k==='⌫'){if(done){done=false;}toks.pop();return show();}
    if(k==='='){if(!toks.length)return;try{ans=calcEval(toks.join(''),ans);res.textContent='= '+calcFmt(ans);done=true;}catch(e){res.textContent='Error — check the expression';}return show();}
    if(done){done=false;toks=/^[+−×÷^²%]/.test(k)?['Ans']:[];}
    toks.push(k);show();
  }
  var K=[['C','C'],['⌫','⌫'],['(','('],[')',')'],
         ['x²','²'],['xʸ','^'],['√','√('],['÷','÷'],
         ['7','7'],['8','8'],['9','9'],['×','×'],
         ['4','4'],['5','5'],['6','6'],['−','−'],
         ['1','1'],['2','2'],['3','3'],['+','+'],
         ['0','0'],['.','.'],['(−)','−'],['=','='],
         ['log','log('],['ln','ln('],['eˣ','e^('],['π','π'],
         ['×10ⁿ','×10^('],['%','%'],['Ans','Ans']];
  var pad=h('div',{class:'cpad'},K.map(function(k){return h('button',{type:'button',class:'ck'+(k[0]==='='?' eq':/^[÷×−+]$/.test(k[0])?' op':k[0]==='C'?' clr':''),onclick:function(){press(k[1]);}},k[0]);}));
  var body=h('div',{class:'cbody',tabindex:'0'},h('div',{class:'cscreen'},disp,res),pad,h('div',{class:'ghint',style:'margin:6px 0 0'},'You can also type with the keyboard. Enter = equals.'));
  body.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;var k=e.key,map={'*':'×','/':'÷','-':'−','+':'+','^':'^','(':'(',')':')','.':'.','%':'%',Enter:'=','=':'=',Backspace:'⌫',Delete:'C'};
    if(/^\d$/.test(k)){press(k);e.preventDefault();}else if(map[k]){press(map[k]);e.preventDefault();}});
  show();var p=floatPanel('Calculator','fcalc',body,onClose);setTimeout(function(){body.focus();},0);return p;
};
/* ---------------- AP Biology formula sheet ---------------- */
function F(html){var d=document.createElement('div');d.innerHTML=html;return d;}   // fixed text written here, never user data
var CHI=[[1,3.84,6.63],[2,5.99,9.21],[3,7.81,11.34],[4,9.49,13.28],[5,11.07,15.09],[6,12.59,16.81],[7,14.07,18.48],[8,15.51,20.09]];
U.formulaContent=function(){return F(
 '<h3>Statistical analysis and probability</h3>'+
 '<p class="fx">Mean: x̄ = (1/n) Σ x<sub>i</sub></p>'+
 '<p class="fx">Standard deviation: s = √[ Σ(x<sub>i</sub> − x̄)² / (n − 1) ]</p>'+
 '<p class="fx">Standard error of the mean: SE<sub>x̄</sub> = s / √n</p>'+
 '<p class="fx">Chi-square: χ² = Σ (o − e)² / e</p>'+
 '<p class="fv">x̄ = sample mean · n = sample size · s = sample standard deviation · o = observed results · e = expected results · Σ = sum of all</p>'+
 '<p class="fv">Degrees of freedom = number of distinct possible outcomes − 1</p>'+
 '<table class="ftab"><thead><tr><th>Degrees of freedom</th>'+CHI.map(function(r){return'<th>'+r[0]+'</th>';}).join('')+'</tr></thead><tbody>'+
 '<tr><th>p = 0.05</th>'+CHI.map(function(r){return'<td>'+r[1]+'</td>';}).join('')+'</tr><tr><th>p = 0.01</th>'+CHI.map(function(r){return'<td>'+r[2]+'</td>';}).join('')+'</tr></tbody></table>'+
 '<p class="fv">Critical values of χ²</p>'+
 '<p class="fx">Mode = the value that occurs most often · Median = the middle value · Range = largest value − smallest value</p>'+
 '<h3>Laws of probability</h3>'+
 '<p class="fx">If A and B are mutually exclusive: P(A or B) = P(A) + P(B)</p>'+
 '<p class="fx">If A and B are independent: P(A and B) = P(A) × P(B)</p>'+
 '<h3>Hardy-Weinberg</h3>'+
 '<p class="fx">p + q = 1 &nbsp;&nbsp;&nbsp; p² + 2pq + q² = 1</p>'+
 '<p class="fv">p = frequency of allele 1 · q = frequency of allele 2</p>'+
 '<h3>Metric prefixes</h3>'+
 '<table class="ftab"><tbody><tr><th>giga (G)</th><td>10⁹</td><th>centi (c)</th><td>10⁻²</td></tr><tr><th>mega (M)</th><td>10⁶</td><th>milli (m)</th><td>10⁻³</td></tr>'+
 '<tr><th>kilo (k)</th><td>10³</td><th>micro (μ)</th><td>10⁻⁶</td></tr><tr><th></th><td></td><th>nano (n)</th><td>10⁻⁹</td></tr><tr><th></th><td></td><th>pico (p)</th><td>10⁻¹²</td></tr></tbody></table>'+
 '<h3>Rate and growth</h3>'+
 '<p class="fx">Rate = dY / dt</p>'+
 '<p class="fx">Population growth: dN/dt = B − D</p>'+
 '<p class="fx">Exponential growth: dN/dt = r<sub>max</sub> N</p>'+
 '<p class="fx">Logistic growth: dN/dt = r<sub>max</sub> N ( (K − N) / K )</p>'+
 '<p class="fv">dY = amount of change · dt = change in time · B = birth rate · D = death rate · N = population size · K = carrying capacity · r<sub>max</sub> = maximum per capita growth rate of the population</p>'+
 '<h3>Simpson’s diversity index</h3>'+
 '<p class="fx">Diversity index = 1 − Σ (n / N)²</p>'+
 '<p class="fv">n = total number of organisms of a particular species · N = total number of organisms of all species</p>'+
 '<h3>Water potential (Ψ)</h3>'+
 '<p class="fx">Ψ = Ψ<sub>P</sub> + Ψ<sub>S</sub></p>'+
 '<p class="fx">Solute potential: Ψ<sub>S</sub> = −iCRT</p>'+
 '<p class="fv">Ψ<sub>P</sub> = pressure potential · Ψ<sub>S</sub> = solute potential · i = ionization constant (1.0 for sucrose, which does not ionize in water) · C = molar concentration · R = pressure constant = 0.0831 liter·bars/(mole·K) · T = temperature in kelvin (°C + 273)</p>'+
 '<p class="fv">The water potential of pure water in an open container is 0 bars; in an open container Ψ<sub>P</sub> = 0.</p>'+
 '<h3>Surface area and volume</h3>'+
 '<table class="ftab"><tbody>'+
 '<tr><th>Sphere</th><td>V = (4/3) π r³</td><td>SA = 4 π r²</td></tr>'+
 '<tr><th>Rectangular solid</th><td>V = l w h</td><td>SA = sum of the areas of all faces</td></tr>'+
 '<tr><th>Cylinder</th><td>V = π r² h</td><td>SA = 2 π r h + 2 π r²</td></tr>'+
 '<tr><th>Cube</th><td>V = s³</td><td>SA = 6 s²</td></tr></tbody></table>'+
 '<p class="fv">r = radius · l = length · h = height · w = width · s = length of one side of a cube · V = volume · SA = surface area</p>'+
 '<h3>pH</h3>'+
 '<p class="fx">pH = −log [H⁺]</p>');};
U.formulaPanel=function(cfg,onClose){
  var body=h('div',{class:'fsbody'});
  if(cfg&&cfg.formulas==='custom'&&cfg.formulaImage)body.appendChild(h('img',{src:cfg.formulaImage,alt:'Formula sheet',style:'width:100%;display:block'}));
  else body.appendChild(U.formulaContent());
  return floatPanel('Formula sheet','fsheet',body,onClose);
};

/* ---------------- Cladogram drawing tool (like on paper: lines, nodes, labels at line ends, traits) ----------------
   Data: {v:1, kind:'cladraw', nodes:[{id,x,y}], edges:[{id,a,b}], labels:{nodeId:text}, traits:[{id,e,f,s}]}
   Space 1000 x 600. A trait sits on edge e at fraction f (0 = end a, 1 = end b). */
var CW=1000,CH=600,CSNAP=25,NODE_R=20,EDGE_R=14;
function cdModel(d){var m={v:1,kind:'cladraw',nodes:[],edges:[],labels:{},traits:[],n:0};
  if(d&&d.kind==='cladraw'){m.nodes=(d.nodes||[]).map(function(p){return{id:String(p.id),x:gnum(p.x),y:gnum(p.y)};});
    m.edges=(d.edges||[]).map(function(e){return{id:String(e.id),a:String(e.a),b:String(e.b)};});
    Object.keys(d.labels||{}).forEach(function(k){m.labels[k]=String(d.labels[k]).slice(0,40);});
    m.traits=(d.traits||[]).map(function(t){return{id:String(t.id),e:String(t.e),f:Math.max(0,Math.min(1,+t.f||0.5)),s:String(t.s||'').slice(0,60)};});m.n=+d.n||500;}
  return m;}
function cdNode(m,id){for(var i=0;i<m.nodes.length;i++)if(m.nodes[i].id===id)return m.nodes[i];return null;}
function cdDeg(m,id){var c=0;m.edges.forEach(function(e){if(e.a===id||e.b===id)c++;});return c;}
function cdSvg(m,opt){opt=opt||{};
  var svg=sv('svg',{viewBox:'0 0 '+CW+' '+CH,class:'gsvg cdsvg'});svg.appendChild(sv('rect',{x:0,y:0,width:CW,height:CH,fill:'#fff'}));
  if(opt.edit){var g=sv('g',{fill:'#cfdae6'});for(var x=CSNAP;x<CW;x+=CSNAP)for(var y=CSNAP;y<CH;y+=CSNAP)g.appendChild(sv('circle',{cx:x,cy:y,r:1.6}));svg.appendChild(g);}
  var gE=sv('g',{}),gT=sv('g',{}),gN=sv('g',{}),gL=sv('g',{});[gE,gT,gN,gL].forEach(function(x){svg.appendChild(x);});
  m.edges.forEach(function(e){var A=cdNode(m,e.a),B=cdNode(m,e.b);if(!A||!B)return;
    gE.appendChild(sv('line',{x1:A.x,y1:A.y,x2:B.x,y2:B.y,stroke:opt.hot===e.id?'#0f6e5c':'#111827','stroke-width':opt.hot===e.id?7:4,'stroke-linecap':'round'}));});
  m.traits.forEach(function(t){var e=null;m.edges.forEach(function(x){if(x.id===t.e)e=x;});if(!e)return;var A=cdNode(m,e.a),B=cdNode(m,e.b);if(!A||!B)return;
    var px=A.x+(B.x-A.x)*t.f,py=A.y+(B.y-A.y)*t.f,len=Math.hypot(B.x-A.x,B.y-A.y)||1,ux=(B.x-A.x)/len,uy=(B.y-A.y)/len;
    gT.appendChild(sv('line',{x1:px-uy*13,y1:py+ux*13,x2:px+uy*13,y2:py-ux*13,stroke:'#c62828','stroke-width':4}));
    gT.appendChild(sv('text',{x:px+16,y:py+6,'font-size':18,'font-weight':700,fill:'#c62828'},t.s));});
  m.nodes.forEach(function(p){var deg=cdDeg(m,p.id),lab=m.labels[p.id];
    if(opt.edit||deg>2||deg===0)gN.appendChild(sv('circle',{cx:p.x,cy:p.y,r:opt.edit?(deg===1?7:6):5,fill:opt.hotNode===p.id?'#0f6e5c':(deg===1&&!lab&&opt.edit?'#fff':'#111827'),stroke:'#111827','stroke-width':2}));
    if(lab){var up=false;m.edges.forEach(function(e){if(e.a===p.id||e.b===p.id){var o=cdNode(m,e.a===p.id?e.b:e.a);if(o&&o.y>p.y+4)up=true;}});
      gL.appendChild(sv('text',up&&deg===1?{x:p.x,y:p.y-14,'text-anchor':'middle','font-size':20,'font-weight':700,fill:'#111827'}:{x:p.x+12,y:p.y+7,'font-size':20,'font-weight':700,fill:'#111827'},lab));}});
  if(!m.edges.length&&!opt.edit)svg.appendChild(sv('text',{x:500,y:300,'text-anchor':'middle','font-size':20,fill:'#5d6878'},'(empty)'));
  return svg;}
U.cladrawView=function(d){var w=h('div',{class:'gview'});w.appendChild(cdSvg(cdModel(d),{}));return w;};
/* The tree the drawing shows, as text (used when Claude grades). */
U.cladrawText=function(d){var m=cdModel(d);if(!m.edges.length)return '';
  var nb={};m.nodes.forEach(function(p){nb[p.id]=[];});m.edges.forEach(function(e){if(nb[e.a]&&nb[e.b]){nb[e.a].push(e);nb[e.b].push(e);}});
  function other(e,id){return e.a===id?e.b:e.a;}
  function tag(e){var t=m.traits.filter(function(x){return x.e===e.id;}).map(function(x){return x.s;});return t.length?' [trait on this branch: '+t.join('; ')+']':'';}
  var seen={},comps=[];
  m.nodes.forEach(function(p){if(seen[p.id]||!nb[p.id].length)return;var comp=[],st=[p.id];seen[p.id]=1;
    while(st.length){var id=st.pop();comp.push(id);nb[id].forEach(function(e){var o=other(e,id);if(!seen[o]){seen[o]=1;st.push(o);}});}comps.push(comp);});
  function txt(comp){var cand=comp.filter(function(id){return nb[id].length===1&&!m.labels[id];});if(!cand.length)cand=comp;
    var root=cand.slice().sort(function(a,b){return cdNode(m,b).y-cdNode(m,a).y;})[0],vis={};
    function ex(n,par){vis[n]=1;var kids=nb[n].filter(function(e){return other(e,n)!==par;});
      if(!kids.length)return m.labels[n]||'(unlabelled end)';
      var parts=kids.map(function(e){var o=other(e,n);return vis[o]?'(loop)':ex(o,n)+tag(e);});
      if(kids.length===1&&!m.labels[n])return parts[0];
      return '('+parts.join(', ')+')'+(m.labels[n]?' {label at branch point: '+m.labels[n]+'}':'');}
    return ex(root,null);}
  var s=comps.map(txt);
  var loose=m.nodes.filter(function(p){return !nb[p.id].length&&m.labels[p.id];}).map(function(p){return m.labels[p.id];});
  return (s.length>1?'NOT CONNECTED — separate pieces: '+s.join(' | '):s[0]||'')+(loose.length?' · labels not on any line: '+loose.join(', '):'');};
U.cladrawEditor=function(opt){
  var m=cdModel(opt.data),hist=[],tool='line',drag=null,svg=null,inputBox=null,hot=null,hotNode=null,clearArmed=false;
  var taxa=(opt.taxa||[]).filter(Boolean),dl='cdl'+Math.random().toString(36).slice(2,8);
  var box=h('div',{class:'gbox'}),bar=h('div',{class:'gbar'}),hint=h('div',{class:'ghint'}),msg=h('div',{class:'ghint',style:'color:var(--bad);min-height:1.1em;margin:4px 2px 0'});
  var TOOLS=[['line','╱ Line'],['node','● Node'],['label','A Label'],['trait','✕ Trait'],['move','✥ Move'],['erase','⌫ Eraser']];
  var HINT={line:'Drag to draw a branch. Start or end on a line to connect to it (a branch point is made there).',node:'Click on a line to add a branch point. Click empty space for a loose point.',
    label:'Click the end of a line, then type the organism’s name and press Enter.',trait:'Click on a line, type the shared derived character (for example “jaws”), press Enter.',
    move:'Drag a point to move it. The lines follow.',erase:'Click a line, a point, a label or a trait to remove it.'};
  function say(t){msg.textContent=t||'';}
  function push(){hist.push(JSON.stringify(m));if(hist.length>80)hist.shift();}
  function out(){return m.edges.length||Object.keys(m.labels).length?JSON.parse(JSON.stringify(m)):null;}
  function changed(){draw();tools();if(opt.onChange)opt.onChange(out());}
  function P(e){var r=svg.getBoundingClientRect();return{x:Math.max(0,Math.min(CW,(e.clientX-r.left)/r.width*CW)),y:Math.max(0,Math.min(CH,(e.clientY-r.top)/r.height*CH))};}
  function snap(p){return{x:Math.round(p.x/CSNAP)*CSNAP,y:Math.round(p.y/CSNAP)*CSNAP};}
  function nearNode(p,r){var best=null,bd=r||NODE_R;m.nodes.forEach(function(n){var d=Math.hypot(n.x-p.x,n.y-p.y);if(d<bd){bd=d;best=n;}});return best;}
  function nearEdge(p,r){var best=null,bd=r||EDGE_R,bt=0;m.edges.forEach(function(e){var A=cdNode(m,e.a),B=cdNode(m,e.b);if(!A||!B)return;var d=segDist(p.x,p.y,A.x,A.y,B.x,B.y);
      if(d<bd){bd=d;best=e;var dx=B.x-A.x,dy=B.y-A.y,l=dx*dx+dy*dy;bt=l?Math.max(0,Math.min(1,((p.x-A.x)*dx+(p.y-A.y)*dy)/l)):0;}});return best?{e:best,t:bt}:null;}
  function addNode(p){var n={id:'n'+(m.n++),x:Math.round(p.x),y:Math.round(p.y)};m.nodes.push(n);return n;}
  function split(e,t){var A=cdNode(m,e.a),B=cdNode(m,e.b),n=addNode({x:A.x+(B.x-A.x)*t,y:A.y+(B.y-A.y)*t});
    var e2={id:'e'+(m.n++),a:n.id,b:e.b};e.b=n.id;m.edges.push(e2);
    m.traits.forEach(function(tr){if(tr.e!==e.id)return;if(tr.f>t){tr.e=e2.id;tr.f=(tr.f-t)/(1-t||1);}else tr.f=tr.f/(t||1);});return n;}
  /* where a line starts or ends: an existing point, a point made on a line, or a new point on the grid */
  function resolve(p){var n=nearNode(p);if(n)return n;var ne=nearEdge(p);if(ne){if(ne.t<0.06)return cdNode(m,ne.e.a);if(ne.t>0.94)return cdNode(m,ne.e.b);return split(ne.e,ne.t);}return addNode(snap(p));}
  function cleanup(){m.nodes=m.nodes.filter(function(n){return cdDeg(m,n.id)>0||m.labels[n.id];});
    var ids={};m.edges.forEach(function(e){ids[e.id]=1;});m.traits=m.traits.filter(function(t){return ids[t.e];});}
  function ask(p,placeholder,initial,done){closeInput();var inp=h('input',{type:'text',maxlength:placeholder==='Organism name'?'40':'60',class:'gtxt',dir:'auto',placeholder:placeholder,value:initial||''});
    if(placeholder==='Organism name'&&taxa.length){inp.setAttribute('list',dl);}
    var el=h('div',{class:'gtxtwrap',style:'left:'+(p.x/CW*100)+'%;top:'+(p.y/CH*100)+'%'},inp,taxa.length&&placeholder==='Organism name'?h('datalist',{id:dl},taxa.map(function(t){return h('option',{value:t});})):null);
    box.appendChild(el);inputBox={el:el,inp:inp,done:done};
    inp.addEventListener('keydown',function(e){e.stopPropagation();if(e.key==='Enter'){e.preventDefault();closeInput(true);}if(e.key==='Escape'){e.preventDefault();closeInput(false);}});
    inp.addEventListener('blur',function(){setTimeout(function(){if(inputBox&&inputBox.inp===inp)closeInput(true);},150);});inp.focus();}
  function closeInput(commit){if(!inputBox)return;var b=inputBox;inputBox=null;b.el.remove();if(commit)b.done(b.inp.value.trim());}
  function down(e){if(e.button>0)return;e.preventDefault();say('');var p=P(e);
    if(tool==='line'){drag={from:p,to:p};svg.setPointerCapture(e.pointerId);return;}
    if(tool==='move'){var n=nearNode(p);if(n){push();drag={node:n};hotNode=n.id;svg.setPointerCapture(e.pointerId);draw();}else say('Drag one of the points (the dots) to move it.');return;}
    if(tool==='node'){push();var ne=nearEdge(p);if(ne)split(ne.e,ne.t);else addNode(snap(p));changed();return;}
    if(tool==='label'){var n2=nearNode(p,26);if(!n2){var ne2=nearEdge(p,20);if(ne2)n2=ne2.t<0.5?cdNode(m,ne2.e.a):cdNode(m,ne2.e.b);}
      if(!n2){say('Click on the end of a line to label it. Draw the line first with “Line”.');return;}
      var target=n2;ask(target,'Organism name',m.labels[target.id],function(v){push();if(v)m.labels[target.id]=v;else delete m.labels[target.id];changed();});return;}
    if(tool==='trait'){var ne3=nearEdge(p,20);if(!ne3){say('Click on a line to put a trait on that branch.');return;}
      var te=ne3.e,tf=ne3.t;ask(p,'Shared trait, e.g. jaws','',function(v){if(!v)return;push();m.traits.push({id:'t'+(m.n++),e:te.id,f:Math.max(0.08,Math.min(0.92,tf)),s:v});changed();});return;}
    if(tool==='erase'){eraseAt(p);}}
  function eraseAt(p){
    var best=null,bd=22;m.traits.forEach(function(t){var e=null;m.edges.forEach(function(x){if(x.id===t.e)e=x;});if(!e)return;var A=cdNode(m,e.a),B=cdNode(m,e.b);
      var px=A.x+(B.x-A.x)*t.f,py=A.y+(B.y-A.y)*t.f,d=Math.min(Math.hypot(px-p.x,py-p.y),(p.x>px&&p.x<px+16+t.s.length*10&&Math.abs(p.y-py+2)<14)?0:1e9);if(d<bd){bd=d;best=t;}});
    if(best){push();m.traits.splice(m.traits.indexOf(best),1);changed();return;}
    for(var id in m.labels){var n=cdNode(m,id);if(!n)continue;var w=m.labels[id].length*11;if((Math.abs(p.x-n.x)<w/2+8&&p.y<n.y&&p.y>n.y-34)||(p.x>n.x+8&&p.x<n.x+16+w&&Math.abs(p.y-n.y)<14)){push();delete m.labels[id];changed();return;}}
    var nn=nearNode(p,14);if(nn){push();m.edges=m.edges.filter(function(e){return e.a!==nn.id&&e.b!==nn.id;});delete m.labels[nn.id];m.nodes.splice(m.nodes.indexOf(nn),1);cleanup();changed();return;}
    var ne=nearEdge(p);if(ne){push();m.edges.splice(m.edges.indexOf(ne.e),1);cleanup();changed();return;}
    say('Nothing here to remove.');}
  function move(e){if(!drag)return;var p=P(e);
    if(drag.node){var q=snap(p),hit=null;m.nodes.forEach(function(n){if(n!==drag.node&&Math.hypot(n.x-q.x,n.y-q.y)<1)hit=n;});if(!hit){drag.node.x=q.x;drag.node.y=q.y;draw();}return;}
    drag.to=p;var a=nearNode(drag.from)||snapOrEdge(drag.from),b=nearNode(p)||snapOrEdge(p);hot=null;draw();
    svg.appendChild(sv('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:'#0f6e5c','stroke-width':4,'stroke-dasharray':'10 7','stroke-linecap':'round'}));}
  function snapOrEdge(p){var ne=nearEdge(p);if(ne){var A=cdNode(m,ne.e.a),B=cdNode(m,ne.e.b);return{x:A.x+(B.x-A.x)*ne.t,y:A.y+(B.y-A.y)*ne.t};}return snap(p);}
  function up(){if(!drag)return;var d=drag;drag=null;hotNode=null;
    if(d.node){cleanup();changed();return;}
    var a0=nearNode(d.from)||snapOrEdge(d.from),b0=nearNode(d.to)||snapOrEdge(d.to);
    if(Math.hypot(b0.x-a0.x,b0.y-a0.y)<20){draw();say('Drag a little further to draw a line.');return;}
    push();var A=resolve(d.from),B=resolve(d.to);
    if(A===B||m.edges.some(function(e){return(e.a===A.id&&e.b===B.id)||(e.a===B.id&&e.b===A.id);})){hist.pop();draw();return;}
    if(m.edges.length>=200){hist.pop();say('That is a lot of lines. Erase some first.');draw();return;}
    m.edges.push({id:'e'+(m.n++),a:A.id,b:B.id});changed();}
  function draw(){var s=cdSvg(m,{edit:true,hot:hot,hotNode:hotNode});if(svg)box.replaceChild(s,svg);else box.appendChild(s);svg=s;
    s.addEventListener('pointerdown',down);s.addEventListener('pointermove',move);s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);}
  function undo(){if(!hist.length)return;closeInput(false);var o=JSON.parse(hist.pop());m.nodes=o.nodes;m.edges=o.edges;m.labels=o.labels;m.traits=o.traits;m.n=o.n;changed();}
  function tools(){bar.innerHTML='';
    TOOLS.forEach(function(t){bar.appendChild(h('button',{type:'button',class:'gbtn'+(tool===t[0]?' on':''),onclick:function(){tool=t[0];closeInput(true);say('');tools();}},t[1]));});
    bar.appendChild(h('span',{class:'gsep'}));
    bar.appendChild(h('button',{type:'button',class:'gbtn',disabled:!hist.length,onclick:undo},'↶ Undo'));
    bar.appendChild(h('button',{type:'button',class:'gbtn'+(clearArmed?' danger':''),disabled:!m.edges.length&&!m.nodes.length,onclick:function(){
      if(!clearArmed){clearArmed=true;tools();setTimeout(function(){clearArmed=false;tools();},3000);return;}clearArmed=false;push();m.nodes=[];m.edges=[];m.labels={};m.traits=[];changed();}},clearArmed?'Click again to clear all':'Clear'));
    hint.textContent=HINT[tool];}
  draw();tools();
  var w=h('div',{class:'gtool'},bar,hint,box,msg);
  if(taxa.length)w.appendChild(h('div',{class:'small muted',style:'margin-top:4px'},'Organisms: '+taxa.join(' · ')));
  return w;
};
/* Show any saved cladogram (drawn or built by joining). */
U.anyCladoView=function(d){return d&&d.kind==='cladraw'?U.cladrawView(d):U.cladoView(d);};
U.cladoHas=function(d){return !!(d&&((d.top&&d.top.length)||(d.edges&&d.edges.length)));};

G.U=U;
})(window);
