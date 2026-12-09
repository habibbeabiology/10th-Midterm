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
G.U=U;
})(window);
