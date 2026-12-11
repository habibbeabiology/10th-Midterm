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

G.U=U;
})(window);
