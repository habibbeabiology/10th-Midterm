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
  answerText:function(q,a){if(q.type==='sa')return(a&&String(a).trim())?String(a):'— no answer —';if(a==null||a==='')return'— no answer —';return U.letter(a)+'. '+(q.options[a]||'');},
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
var AX={x0:100,y0:620,x1:960,y1:40};   // where the teacher-provided axes are drawn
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
    if(cfg.xLabel)svg.appendChild(sv('text',{x:(AX.x0+AX.x1)/2,y:GH-22,'text-anchor':'middle','font-size':24,'font-weight':700,fill:'#111827'},cfg.xLabel));
    if(cfg.yLabel)svg.appendChild(sv('text',{x:0,y:0,transform:'translate(40 '+((AX.y0+AX.y1)/2)+') rotate(-90)','text-anchor':'middle','font-size':24,'font-weight':700,fill:'#111827'},cfg.yLabel));}
  var items=sv('g',{});svg.appendChild(items);svg._items=items;return svg;
}
function drawItem(it,i){var c=GCOL[it.c|0]||GCOL[0],e;
  if(it.t==='pen'){var p=it.p||[],d='';for(var k=0;k+1<p.length;k+=2)d+=(k?' L':'M')+gnum(p[k])+' '+gnum(p[k+1]);e=sv('path',{d:d,stroke:c,'stroke-width':4,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});}
  else if(it.t==='line'){var a=it.a||[];e=sv('line',{x1:gnum(a[0]),y1:gnum(a[1]),x2:gnum(a[2]),y2:gnum(a[3]),stroke:c,'stroke-width':4,'stroke-linecap':'round'});}
  else if(it.t==='pt'){e=sv('circle',{cx:gnum(it.x),cy:gnum(it.y),r:8,fill:c});}
  else if(it.t==='bar'){var x=Math.min(gnum(it.x1),gnum(it.x2)),y=Math.min(gnum(it.y1),gnum(it.y2));e=sv('rect',{x:x,y:y,width:Math.abs(gnum(it.x2)-gnum(it.x1)),height:Math.abs(gnum(it.y2)-gnum(it.y1)),fill:c,'fill-opacity':.28,stroke:c,'stroke-width':3});}
  else if(it.t==='txt'){e=sv('text',{x:gnum(it.x),y:gnum(it.y),'font-size':24,'font-weight':600,fill:c},String(it.s||'').slice(0,80));}
  if(e&&i!=null)e.setAttribute('data-i',i);return e;}
function drawAll(svg,data){var g=svg._items;while(g.firstChild)g.removeChild(g.firstChild);((data&&data.items)||[]).forEach(function(it,i){var e=drawItem(it,i);if(e)g.appendChild(e);});}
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
  var data={v:1,items:((opt.data&&opt.data.items)||[]).slice()},hist=[],tool='pt',color=0,snap=true,cur=null,drag=null,clearArmed=false;
  var svg=graphBase(opt),box=h('div',{class:'gbox'});box.appendChild(svg);
  var TOOLS=[['pt','● Point'],['line','╱ Line'],['bar','▮ Bar'],['pen','✎ Draw'],['txt','T Label'],['erase','⌫ Eraser']];
  var bar=h('div',{class:'gbar'});
  function btns(){bar.innerHTML='';
    TOOLS.forEach(function(t){bar.appendChild(h('button',{type:'button',class:'gbtn'+(tool===t[0]?' on':''),onclick:function(){tool=t[0];closeTxt();btns();}},t[1]));});
    bar.appendChild(h('span',{class:'gsep'}));
    GCOL.forEach(function(c,i){bar.appendChild(h('button',{type:'button',class:'gcol'+(color===i?' on':''),title:GNAME[i],'aria-label':GNAME[i],style:'background:'+c,onclick:function(){color=i;btns();}}));});
    bar.appendChild(h('span',{class:'gsep'}));
    bar.appendChild(h('label',{class:'gsnap'},h('input',{type:'checkbox',checked:snap,onchange:function(e){snap=e.target.checked;}}),'Snap to grid'));
    bar.appendChild(h('button',{type:'button',class:'gbtn',disabled:!hist.length,onclick:undo},'↶ Undo'));
    bar.appendChild(h('button',{type:'button',class:'gbtn'+(clearArmed?' danger':''),disabled:!data.items.length,onclick:function(){if(!clearArmed){clearArmed=true;btns();setTimeout(function(){clearArmed=false;btns();},3000);return;}clearArmed=false;push();data.items=[];changed();}},clearArmed?'Click again to clear all':'Clear'));
    hint.textContent={pt:'Click to place a data point.',line:'Drag to draw a straight line (connect points, axes, tick marks).',bar:'Drag from the x-axis up to draw a bar.',pen:'Drag to draw freely (curves, arrows).',txt:'Click where the label goes, type it, press Enter (axis titles, units, numbers, key).',erase:'Click on anything to remove it.'}[tool];}
  var hint=h('div',{class:'ghint'});
  function push(){hist.push(JSON.stringify(data.items));if(hist.length>60)hist.shift();}
  function undo(){if(!hist.length)return;data.items=JSON.parse(hist.pop());changed();}
  function changed(){drawAll(svg,data);btns();if(opt.onChange)opt.onChange(data.items.length?{v:1,items:data.items}:null);}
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
  svg.addEventListener('pointermove',function(e){if(!drag)return;var p=P(e);
    if(drag.t==='erase'){eraseAt(p);return;}
    if(drag.t==='pen'){var n=drag.p.length;if(Math.hypot(p.x-drag.p[n-2],p.y-drag.p[n-1])>=5&&n<800)drag.p.push(p.x,p.y);}
    else{var q=S(p);if(drag.t==='line'){drag.a[2]=q.x;drag.a[3]=q.y;}else{drag.x2=q.x;drag.y2=q.y;}}
    var ne=drawItem(drag);svg._items.replaceChild(ne,cur);cur=ne;});
  function up(){if(!drag)return;var d=drag;drag=null;if(cur){cur.remove();cur=null;}
    if(d.t==='erase')return;
    var ok=d.t==='pen'?d.p.length>=4:d.t==='line'?Math.hypot(d.a[2]-d.a[0],d.a[3]-d.a[1])>=8:(Math.abs(d.x2-d.x1)>=8&&Math.abs(d.y2-d.y1)>=8);
    if(ok){push();data.items.push(d);if(data.items.length>400)data.items.shift();changed();}}
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  drawAll(svg,data);btns();
  return h('div',{class:'gtool'},bar,hint,box);
};

G.U=U;
})(window);
