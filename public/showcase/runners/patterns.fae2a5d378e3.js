function rt(t){let{clamp:n,step:r,draw:o}=t,s=0,e=!1,a=!1,c=0,i=0;function u(p){s=a?0:requestAnimationFrame(u);let m=c?Math.min(n,(p-c)/1e3):0;c=p,m>0&&(i=i?i*.95+1/m*.05:1/m),a||r(m),o()}return{start(){e||(e=!0,c=0,s=requestAnimationFrame(u))},stop(){e=!1,cancelAnimationFrame(s)},setHeld(p){a=p,!p&&e&&!s&&(c=0,s=requestAnimationFrame(u))},repaint(){e&&!s&&(s=requestAnimationFrame(u))},held:()=>a,fps:()=>i,running:()=>e}}var Jt=600;function ot(t){return Math.max(0,Math.min(Jt,Number(t)||0))}var at="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";var _e=t=>Math.max(1,Math.ceil(Math.log2(t+1)));function Zt(t,n){let r=new TextEncoder,o="",s=0;for(let e of t){let a=r.encode(e).length;if(s+a>n)break;o+=e,s+=a}return o}var en=(t,n)=>new TextEncoder().encode(Zt(t,n));function st(t){switch(t.kind){case"text":return _e(t.bytes);case"num":return t.bits;case"bool":return 1;case"enum":return Math.max(1,Math.ceil(Math.log2(Math.max(2,t.options.length))));case"set":return t.options.length}}function tn(t,n){switch(t.kind){case"bool":return n?1:0;case"enum":{let r=t.options.indexOf(String(n));return r<0?0:r}case"set":{let r=Array.isArray(n)?n.map(String):[];return t.options.reduce((o,s,e)=>r.includes(s)?o|1<<e:o,0)}case"num":{let r=Math.round((Number(n)-t.origin)/t.grid);return Number.isFinite(r)?Math.min(2**t.bits-1,Math.max(0,r)):0}}}function nn(t,n){switch(t.kind){case"bool":return n===1;case"enum":return t.options[Math.min(n,t.options.length-1)];case"set":return t.options.filter((r,o)=>n&1<<o);case"num":return Number((t.origin+n*t.grid).toPrecision(12))}}function it(t,n){let r=t.map(a=>!a.retired&&a.key in n),o=[];for(let a=0;a<r.length;a+=7){o.push(a+7<r.length?1:0);for(let c=0;c<7;c++)o.push(r[a+c]?1:0)}let s=(a,c)=>{for(let i=c-1;i>=0;i--)o.push(a>>i&1)};t.forEach((a,c)=>{if(r[c]){if(a.kind==="text"){let i=en(String(n[a.key]??""),a.bytes);s(i.length,_e(a.bytes));for(let u of i)s(u,8);return}s(tn(a,n[a.key]),st(a))}});let e="";for(let a=0;a<o.length;a+=6){let c=0;for(let i=0;i<6;i++)c=c<<1|(o[a+i]??0);e+=at[c]}return e}function Re(t,n){if(n==="")return null;let r=[];for(let c of n){let i=at.indexOf(c);if(i<0)return null;for(let u=5;u>=0;u--)r.push(i>>u&1)}let o=0,s=[];for(;;){if(o+7>=r.length+1&&s.length===0)return null;let c=r[o];if(c===void 0)return null;o+=1;for(let i=0;i<7;i++)s.push(r[o+i]===1);if(o+=7,c===0)break;if(o>=r.length)return null}let e=c=>{if(o+c>r.length)return null;let i=0;for(let u=0;u<c;u++)i=i<<1|r[o+u];return o+=c,i},a={};for(let[c,i]of t.entries()){if(!s[c])continue;if(i.kind==="text"){let p=e(_e(i.bytes));if(p===null||p>i.bytes)return null;let m=new Uint8Array(p);for(let b=0;b<p;b++){let h=e(8);if(h===null)return null;m[b]=h}a[i.key]=new TextDecoder().decode(m);continue}let u=e(st(i));if(u===null)return null;a[i.key]=nn(i,u)}return a}var De=t=>(t%360+360)%360;function lt(t,n,r){let o=t.getContext("2d",r);if(!o)throw new Error(`${n}: no 2d context`);return o}function rn(t){return{width:t.clientWidth||window.innerWidth,height:t.clientHeight||window.innerHeight,dpr:Math.min(window.devicePixelRatio||1,2)}}function ct(t,n){let r=rn(t);return n&&r.width===n.width&&r.height===n.height&&r.dpr===n.dpr?null:(t.width=Math.round(r.width*r.dpr),t.height=Math.round(r.height*r.dpr),r)}function He(t){let n=t|0;return n=Math.imul(n^n>>>16,73244475),n=Math.imul(n^n>>>16,73244475),(n^n>>>16)>>>0}function ie(t,...n){let r=He(t);for(let o of n)r=He(r^He(o));return r>>>0}function le(t){let n=t|0;return()=>{n=n+1831565813|0;let r=Math.imul(n^n>>>15,1|n);return r=r+Math.imul(r^r>>>7,61|r)^r,((r^r>>>14)>>>0)/4294967296}}var ce=["sine","triangle","saw","square","random"],Ae=t=>["slider",...Array.from({length:t},(n,r)=>`osc${r+1}`)];var ue={min:.25,max:60,step:.05,scale:"log"},ke={min:0,max:.9,step:.05};function Pe(t){return[{key:`osc${t}Shape`,kind:"enum",options:[...ce]},{key:`osc${t}Period`,kind:"num",grid:.05,origin:ue.min,bits:11},{key:`osc${t}Spread`,kind:"num",grid:.05,origin:0,bits:5}]}var de=(t,n)=>({key:t,kind:"enum",options:Ae(n)});function Ue(t,n,r){return n==="slider"?null:{shape:t[`${n}Shape`],period:t[`${n}Period`],spread:t[`${n}Spread`],voice:r}}var ut=1473;function on(t){let n=le(ie(t,ut));return{phase:n(),stray:2*n()-1}}function an(t,n){let r=Math.floor(n),o=a=>le(ie(t,ut,a))(),s=n-r,e=s*s*(3-2*s);return o(r)+(o(r+1)-o(r))*e}function dt(t,n,r){let{phase:o,stray:s}=on(n),e=n===0?t.period:Math.max(.05,t.period*(1+Math.min(.95,t.spread)*s));return Le(t.shape,r/e+o,n)}function Le(t,n,r=0){let o=n-Math.floor(n);switch(t){case"sine":return .5-.5*Math.cos(2*Math.PI*o);case"triangle":return o<.5?2*o:2-2*o;case"saw":return o;case"square":return o<.5?0:1;case"random":return an(r,n)}}function pt(t,n,r,o=!1){return o&&t>0&&n>0?t*(n/t)**r:t+(n-t)*r}var te=6,Q=10,sn=2e5,qe=Math.PI*2;function pe(t,n,r){let o=Math.imul(t|0,668265261)^Math.imul(n|0,374761393)^Math.imul(r|0,2654435761);return o=Math.imul(o^o>>>15,2246822507),o=Math.imul(o^o>>>13,3266489909),o^=o>>>16,(o>>>0)/4294967296}var ne=(t,n)=>(t%n+n)%n,Se=t=>Math.min(1,Math.max(0,t));function ln(t,n,r){return t==="square"?ne(n+r,2):ne(n-Math.floor(r/2)-r,3)}var cn=t=>t==="square"?2:3;function Ce(t,n,r,o,s,e){if(t.voice===0||!t.osc)return t.value;let a,c,i;t.voice===1?(a=n/r,i=n+1,c=2*pe(i,17,0)-1):(a=pe(o,s,31),c=2*pe(o,s,57)-1,i=Math.floor(pe(o,s,91)*997)+1);let{shape:u,period:p,spread:m}=t.osc,b=Math.max(.05,p*(1+Math.min(.95,m)*c)),[h,A]=t.ends;return h+(A-h)*Le(u,e/b+a,i)}function ve(t,n,r,o,s){let e=t.oscTime,a=Se(Ce(t.presence,n,r,o,s,e)),c=Ce(t.weight,n,r,o,s,e);if(t.hold<=0||t.presence.voice===2||t.weight.voice===2)return[a,c];let i=Math.max(t.full,1e-4),u=[],p=0;for(let F=0;F<r;F++){let j=Se(Ce(t.presence,F,r,o,s,e)),$=Se(Ce(t.weight,F,r,o,s,e)/i);u.push(j*$),p=Math.max(p,j*$)}if(p>=t.hold)return[a,c];let m=4,b=u.reduce((F,j)=>F+Math.exp(m*(j-p)),0),h=Se(c/i),A=a*h+(t.hold-p)*Math.exp(m*(a*h-p))/b,T=(1-a)*(1-h),C=a*(1-h)+h*(1-a),W=a*h-A,_=T>1e-5?(-C+Math.sqrt(Math.max(0,C*C-4*T*W)))/(2*T):-W/Math.max(C,1e-5);return _=Se(_),[a+(1-a)*_,(h+(1-h)*_)*i]}var Oe=2048,un=qe*5/12;function dn(t,n){let[r,o]=t.origin,s=Math.cos(-t.angle),e=Math.sin(-t.angle),a=1/0,c=-1/0;for(let[u,p]of[[-t.width/2,-t.height/2],[t.width/2,-t.height/2],[-t.width/2,t.height/2],[t.width/2,t.height/2]]){let m=(s*u-e*p)/t.scale+r,b=(e*u+s*p)/t.scale+o,h=m*n.across[0]+b*n.across[1];a=Math.min(a,h),c=Math.max(c,h)}let i=Math.floor(a-n.slack);return{lo:i,count:Math.min(Oe,Math.floor(c+n.slack)-i+1)}}function mt(t,n,r,o,s){let e=dn(n,o),a=t.presence.voice===2||t.weight.voice===2,c=a?[]:[ve(t,0,2,0,0),ve(t,1,2,0,0)],{depth:i,rate:u,phase:p,least:m,most:b}=o.swell;for(let h=0;h<e.count;h++){let A=e.lo+h,T=ne(A,2),[C,W]=a?ve(t,T,2,A,r):c[T],_=1+t.morph*i*Math.sin(t.time*qe*u+ne(A,12)*un+p);s[h*2]=C,s[h*2+1]=Math.min(b,Math.max(m,W*_))}return e}function ht(t,n,r){let s=t.lattice==="hex"?Math.sqrt(3)/2:1,e=t.lattice==="square"?0:.5,a=cn(t.lattice),c=t.presence.voice===2||t.weight.voice===2,i=c?[]:Array.from({length:a},(v,R)=>ve(t,R,a,0,0)),u=Math.cos(-n.angle),p=Math.sin(-n.angle),m=1/0,b=-1/0,h=1/0,A=-1/0;for(let[v,R]of[[-n.width/2,-n.height/2],[n.width/2,-n.height/2],[-n.width/2,n.height/2],[n.width/2,n.height/2]]){let E=(u*v-p*R)/n.scale,P=(p*v+u*R)/n.scale;m=Math.min(m,E),b=Math.max(b,E),h=Math.min(h,P),A=Math.max(A,P)}let T=2,[C,W]=n.origin,_=Math.floor((h+W)/s)-T,F=Math.floor((A+W)/s)+T,j=Math.ceil(b-m)+2*T+2,$=(F-_+1)*j,M=r??{shapes:new Float32Array(0),shapeCount:0,links:new Float32Array(0),linkCount:0,tooFine:!1};if(M.shapeCount=0,M.linkCount=0,M.tooFine=$>sn,M.tooFine)return M;M.shapes.length<$*te&&(M.shapes=new Float32Array($*te)),t.links>0&&M.links.length<$*3*Q&&(M.links=new Float32Array($*3*Q));let Z=[];for(let v=_;v<=F;v++){let R=e*ne(v,2),E=Math.floor(m+C-R)-T,P=Math.floor(b+C-R)+T,Y=[];for(let l=E;l<=P;l++){let N=ln(t.lattice,l,v),D=1+t.vary*.3*(pe(l,v,7)-.5),q=t.vary*(pe(l,v,3)-.5)*qe;t.gears&&(q+=(N===1?-1:1)*t.morph*t.time*.6);let[H,G]=c?ve(t,N,a,l,v):i[N],V=l+.5+R-C,z=(v+.5)*s-W,ge=G*.5*D;if(Y.push({x:V,y:z,ink:N,p:H,hw:t.links*.25*G*D}),H>0&&ge>0){let X=M.shapeCount++*te;M.shapes[X]=V,M.shapes[X+1]=z,M.shapes[X+2]=ge,M.shapes[X+3]=q,M.shapes[X+4]=H,M.shapes[X+5]=N}}Z.push({start:E,nodes:Y})}if(t.links<=0)return M;let fe=(v,R)=>{if((v.p<=0||v.hw<=0)&&(R.p<=0||R.hw<=0))return;let E=M.linkCount++*Q,P=M.links;P[E]=v.x,P[E+1]=v.y,P[E+2]=v.hw,P[E+3]=v.p,P[E+4]=v.ink,P[E+5]=R.x,P[E+6]=R.y,P[E+7]=R.hw,P[E+8]=R.p,P[E+9]=R.ink};for(let v=0;v<Z.length;v++){let R=Z[v],E=Z[v+1],P=_+v;R.nodes.forEach((Y,l)=>{let N=R.nodes[l+1];if(N&&fe(Y,N),!E)return;let D=R.start+l,q=e*ne(P,2),H=e*ne(P+1,2),G=e===0?[D+.5+q]:[D+q,D+1+q];for(let V of G){let z=E.nodes[Math.round(V-.5-H)-E.start];z&&fe(Y,z)}})}return M}var pn="timescale";var Ke={min:.1,max:10,step:.001,scale:"log"},ft={key:pn,kind:"num",grid:.001,origin:.1,bits:14};function gt(t={}){return{...Ke,min:t.min??Ke.min,max:t.max??Ke.max}}function bt(t,n){let r=s=>s.replace(/By$/,"Per"),o=(s,e,a)=>s[e]===a&&!n(s,e);return{perOf:r,follows:o,usesOsc:(s,e)=>t.some(a=>o(s,a,e)),copiesOf:(s,e)=>t.some(a=>o(s,a,e)&&s[r(a)]!=="scene")}}function We(t,n,r){let o=r!==void 0?Math.min(r,t.step):t.step;if(t.scale!=="log")return o;let s=Math.max(Math.abs(n),Number.MIN_VALUE);return Math.max(o,10**(Math.floor(Math.log10(s))-2))}function yt(t,n,r){if(!Number.isFinite(n))return n;let o=We(t,n,r);return o>0?Number((Math.round(n/o)*o).toPrecision(10)):n}var wt=(t,n,r)=>Math.min(r,Math.max(n,t)),L=(t,n,r)=>t.includes(n)?n:r;function xt(t,n){let{finer:r,untracked:o}=n;return{gridFor(s,e){let a=t[s];return a?We(a,e,r?.[s]):0},snap(s,e){let a=t[s];return a?yt(a,e,r?.[s]):o==="round"?Math.round(e):e}}}function kt(t){let{registry:n,normalize:r,upgrade:o,legacy:s}=t,e=c=>{let i=c.get("s");return i?Re(n,i):null};function a(c){let i=new URLSearchParams;return i.set("s",it(n,c)),i}return{settingsToQuery:a,urlForSettings:(c,i)=>`${i}?${a(c).toString()}`,settingsFromQuery(c){let i=e(c);return i?r(o?o(i):i):s?s.read(c):r({})},namesASetting:c=>e(c)!==null||(s?.names(c)??!1)}}function St(t,n){return(r,o)=>t({...r,seed:o??Math.floor(Math.random()*(n.max+1))})}var Et=1,$e=["lines","weave","tartan","blobs"],mn=["mono","accent","analogous","complementary","split","triad","square","bw"],hn=["dark","light","tint"],fn=["square","brick","hex"],gn=["same","lines","weave","tartan","blobs"],Ge=["sine","zigzag","steps"],bn=["seeded","even","camel","stewart"],yn=["harmony","sett"],wn=["camel","stewart"],Tt=t=>t.dyes==="sett"&&wn.includes(t.sett),Ve=["blob","circle","polygon","star","flower","motif"],vt=["scene","ink","each"],me=3,Ee=Ae(me),xn=["presenceBy","weightBy","angleBy","shiftBy","hueBy"],Mt={min:0,max:999999};function kn(t,n){return t.mode===n||t.layers>1&&t.upper===n}var Sn=t=>["lines","weave","blobs"].some(n=>kn(t,n)),vn=(t,n)=>{switch(n){case"presenceBy":case"weightBy":return!Sn(t);case"shiftBy":return t.layers===1;case"hueBy":return t.harmony==="bw";default:return!1}},Rt=bt(xn,vn),Ar=Rt.usesOsc,Pr=Rt.copiesOf;var En={mode:"tartan",scale:160,angle:0,weight:.4,cross:1,stripes:6,thread:3,wobble:.4,lattice:"square",vary:0,wave:"sine",sett:"seeded",dyes:"harmony",layers:1,upper:"same",ratio:1.62,shift:.5,turn:0,veil:.6,harmony:"complementary",hue:150,chroma:.12,light:.5,spread:.3,ground:"dark",drift:4,evolve:.3,morph:.3,spin:0,swatches:!1,form:"blob",sides:6,links:0,presence:1,hold:.3,osc1Shape:"sine",osc1Period:8,osc1Spread:0,osc2Shape:"triangle",osc2Period:20,osc2Spread:0,osc3Shape:"random",osc3Period:12,osc3Spread:0,presenceBy:"slider",presencePer:"ink",presenceTo:0,weightBy:"slider",weightPer:"ink",weightTo:.2,angleBy:"slider",angleTo:30,shiftBy:"slider",shiftTo:0,hueBy:"slider",hueTo:210,seed:1,timescale:1},At={scale:{min:8,max:480,step:1},angle:{min:0,max:180,step:1},weight:{min:.05,max:.95,step:.01},cross:{min:1,max:3,step:1},stripes:{min:2,max:12,step:1},thread:{min:1,max:16,step:.5},wobble:{min:0,max:1,step:.01},vary:{min:0,max:1,step:.01},layers:{min:1,max:3,step:1},ratio:{min:.5,max:2,step:.01},shift:{min:0,max:1,step:.01},turn:{min:0,max:90,step:1},veil:{min:0,max:1,step:.01},hue:{min:0,max:360,step:1},chroma:{min:0,max:.3,step:.005},light:{min:.2,max:.9,step:.01},spread:{min:0,max:.6,step:.01},drift:{min:0,max:60,step:.5},evolve:{min:0,max:2,step:.01},morph:{min:0,max:1,step:.01},spin:{min:0,max:30,step:.5},sides:{min:3,max:12,step:1},links:{min:0,max:1,step:.01},presence:{min:0,max:1,step:.01},hold:{min:0,max:1,step:.01},osc1Period:ue,osc1Spread:ke,osc2Period:ue,osc2Spread:ke,osc3Period:ue,osc3Spread:ke,presenceTo:{min:0,max:1,step:.01},weightTo:{min:0,max:.95,step:.01},angleTo:{min:0,max:180,step:1},shiftTo:{min:0,max:1,step:.01},hueTo:{min:0,max:360,step:1},timescale:gt()},Tn={...Object.fromEntries(Object.entries(At).map(([t,n])=>[t,{min:n.min,max:n.max}])),seed:Mt},Pt=xt(At,{untracked:"round"}),Lr=Pt.gridFor,Mn=Pt.snap;function Fe(t,n=En){let r={...n,...t},o={...r,mode:L($e,r.mode,n.mode),harmony:L(mn,r.harmony,n.harmony),ground:L(hn,r.ground,n.ground),lattice:L(fn,r.lattice,n.lattice),swatches:typeof r.swatches=="boolean"?r.swatches:n.swatches,upper:L(gn,r.upper,n.upper),wave:L(Ge,r.wave,n.wave),sett:L(bn,r.sett,n.sett),dyes:L(yn,r.dyes,n.dyes),form:L(Ve,r.form,n.form),osc1Shape:L(ce,r.osc1Shape,n.osc1Shape),osc2Shape:L(ce,r.osc2Shape,n.osc2Shape),osc3Shape:L(ce,r.osc3Shape,n.osc3Shape),presenceBy:L(Ee,r.presenceBy,n.presenceBy),presencePer:L(vt,r.presencePer,n.presencePer),weightBy:L(Ee,r.weightBy,n.weightBy),weightPer:L(vt,r.weightPer,n.weightPer),angleBy:L(Ee,r.angleBy,n.angleBy),shiftBy:L(Ee,r.shiftBy,n.shiftBy),hueBy:L(Ee,r.hueBy,n.hueBy)};for(let[s,e]of Object.entries(Tn)){let a=Number(o[s]);o[s]=Number.isFinite(a)?wt(a,e.min,e.max):n[s],o[s]=Mn(s,o[s])}return o}var ze=[{key:"mode",kind:"enum",options:["lines","weave","tartan","blobs"]},{key:"scale",kind:"num",grid:1,origin:8,bits:9},{key:"angle",kind:"num",grid:1,origin:0,bits:8},{key:"weight",kind:"num",grid:.01,origin:.05,bits:7},{key:"cross",kind:"num",grid:1,origin:1,bits:2},{key:"stripes",kind:"num",grid:1,origin:2,bits:4},{key:"thread",kind:"num",grid:.5,origin:1,bits:5},{key:"wobble",kind:"num",grid:.01,origin:0,bits:7},{key:"layers",kind:"num",grid:1,origin:1,bits:2},{key:"ratio",kind:"num",grid:.01,origin:.5,bits:8},{key:"shift",kind:"num",grid:.01,origin:0,bits:7},{key:"turn",kind:"num",grid:1,origin:0,bits:7},{key:"veil",kind:"num",grid:.01,origin:0,bits:7},{key:"harmony",kind:"enum",options:["mono","analogous","complementary","split","triad","square","bw"],retired:!0},{key:"hue",kind:"num",grid:1,origin:0,bits:9},{key:"chroma",kind:"num",grid:.005,origin:0,bits:6},{key:"light",kind:"num",grid:.01,origin:.2,bits:7},{key:"spread",kind:"num",grid:.01,origin:0,bits:6},{key:"ground",kind:"enum",options:["dark","light","tint"]},{key:"drift",kind:"num",grid:.5,origin:0,bits:7},{key:"evolve",kind:"num",grid:.01,origin:0,bits:8},{key:"morph",kind:"num",grid:.01,origin:0,bits:7},{key:"spin",kind:"num",grid:.5,origin:0,bits:6},{key:"seed",kind:"num",grid:1,origin:0,bits:20},ft,{key:"harmony",kind:"enum",options:["mono","accent","analogous","complementary","split","triad","square","bw"]},{key:"lattice",kind:"enum",options:["square","brick","hex"]},{key:"vary",kind:"num",grid:.01,origin:0,bits:7},{key:"swatches",kind:"bool"},{key:"upper",kind:"enum",options:["same","lines","weave","tartan","blobs"]},{key:"wave",kind:"enum",options:["sine","zigzag"],retired:!0},{key:"sett",kind:"enum",options:["seeded","even"],retired:!0},{key:"form",kind:"enum",options:["blob","circle","polygon","star","flower","motif"]},{key:"sides",kind:"num",grid:1,origin:3,bits:4},{key:"presence",kind:"num",grid:.01,origin:0,bits:7},...Pe(1),...Pe(2),...Pe(3),de("presenceBy",me),{key:"presencePer",kind:"enum",options:["scene","ink","each"]},{key:"presenceTo",kind:"num",grid:.01,origin:0,bits:7},de("weightBy",me),{key:"weightPer",kind:"enum",options:["scene","ink","each"]},{key:"weightTo",kind:"num",grid:.01,origin:.05,bits:7,retired:!0},de("angleBy",me),{key:"angleTo",kind:"num",grid:1,origin:0,bits:8},de("shiftBy",me),{key:"shiftTo",kind:"num",grid:.01,origin:0,bits:7},de("hueBy",me),{key:"hueTo",kind:"num",grid:1,origin:0,bits:9},{key:"weightTo",kind:"num",grid:.01,origin:0,bits:7},{key:"hold",kind:"num",grid:.01,origin:0,bits:7},{key:"wave",kind:"enum",options:["sine","zigzag","steps"]},{key:"links",kind:"num",grid:.01,origin:0,bits:7},{key:"sett",kind:"enum",options:["seeded","even","camel","stewart"]},{key:"dyes",kind:"enum",options:["harmony","sett"]}],{settingsToQuery:Cr,urlForSettings:Or,settingsFromQuery:Fr,namesASetting:Nr}=kt({registry:ze,normalize:Fe}),Br=St(Fe,Mt);var I=5,Be=3,je=5;function Ie(t,n,r){let o=r*Math.PI/180,s=n*Math.cos(o),e=n*Math.sin(o),a=(t+.3963377774*s+.2158037573*e)**3,c=(t-.1055613458*s-.0638541728*e)**3,i=(t-.0894841775*s-1.291485548*e)**3,u=[4.0767416621*a-3.3077115913*c+.2309699292*i,-1.2684380046*a+2.6097574011*c-.3413193965*i,-.0041960863*a-.7034186147*c+1.707614701*i],p=m=>m<=.0031308?12.92*m:1.055*Math.sign(m)*Math.abs(m)**(1/2.4)-.055;return[p(u[0]),p(u[1]),p(u[2])]}var Lt=t=>t.every(n=>n>=-1e-4&&n<=1+1e-4);function Rn(t,n,r){let o=0,s=n;if(Lt(Ie(t,n,r)))return n;for(let e=0;e<18;e++){let a=(o+s)/2;Lt(Ie(t,a,r))?o=a:s=a}return o}function re(t,n,r){let o=Math.min(.99,Math.max(.01,t));return Ie(o,Rn(o,n,r),r).map(e=>Math.min(1,Math.max(0,e)))}var An={mono:[0],analogous:[0,-30,30],complementary:[0,180],split:[0,150,210],triad:[0,120,240],square:[0,90,180,270]},Pn=[0,-1,1,-.5,.5],Qe={camel:{dyes:[[.74,.07,75],[.2,.005,75],[.96,.01,90],[.5,.17,27]],half:[[0,24],[1,6],[0,4],[1,6],[0,4],[1,6],[0,24],[2,3],[0,12],[3,3]]},stewart:{dyes:[[.5,.19,27],[.3,.09,262],[.18,.005,262],[.86,.15,95],[.96,.01,90],[.42,.09,155]],half:[[0,56],[1,8],[2,10],[3,2],[2,10],[4,2],[2,10],[5,14],[0,8],[4,2],[0,8]]}},Ut=t=>t in Qe;function Ct(t,n=0){let{chroma:r,light:o,spread:s,ground:e}=t,a=De(t.hue+n);if(Tt(t)&&Ut(t.sett)){let[u,...p]=Qe[t.sett].dyes,m=([b,h,A])=>re(b,h,A);return{ground:m(u),inks:Array.from({length:I},(b,h)=>m(p[h%p.length]))}}if(t.harmony==="bw"){let u=e==="light"?0:1,p=e==="light"?1:-1,m=e==="light"?1:e==="tint"?.32:0,b=[];for(let h=0;h<I;h++){let A=Ft(u+p*s*[0,1,.5,1.5,.25][h]);b.push(A)}return{ground:Ft(m),inks:b}}let c=[];if(t.harmony==="accent"){for(let u of[0,-1,1,-.5])c.push(re(o+s/2*u,r,a));return c.splice(Be,0,re(o,r,a+180)),c.length=I,{ground:Ot(t,a),inks:c}}let i=An[t.harmony];for(let u=0;u<I;u++){let p=Math.floor(u/i.length),m=a+i[u%i.length];c.push(re(o+s/2*Pn[p],r,m))}return{ground:Ot(t,a),inks:c}}function Ot({ground:t,chroma:n},r){return t==="dark"?re(.14,Math.min(.03,n*.25),r):t==="light"?re(.96,Math.min(.02,n*.15),r):re(.3,n*.7,r)}function Ft(t){let n=Ie(Math.min(1,Math.max(0,t)),0,0)[0],r=Math.min(1,Math.max(0,n));return[r,r,r]}var Xe=t=>`#${t.map(n=>Math.round(n*255).toString(16).padStart(2,"0")).join("")}`,Ne=[2,4,4,6,8,8,12,16,24,32];function Ln(t,n,r="seeded",o=!1){if(Ut(r)){let{half:i}=Qe[r],u=i.reduce((p,[,m])=>p+m,0);return i.map(([p,m])=>({width:m/u,ink:p===0?I:p-1}))}if(r==="even")return Array.from({length:n},(i,u)=>({width:1/n,ink:u%2===0?I:Math.floor(u/2)%I}));let s=le(ie(t,1)),e=[],a=-1;for(let i=0;i<n;i++){let u=Math.floor(s()*(I+1));u===a&&(u=(u+1)%(I+1)),a=u;let p=Ne[Math.floor(s()*Ne.length)];e.push({width:o&&u===Be?Ne[0]:p,ink:u})}if(o&&!e.some(i=>i.ink===Be)){let i=e.reduce((u,p,m)=>p.width<e[u].width?m:u,0);e[i]={width:Ne[0],ink:Be}}let c=e.reduce((i,u)=>i+u.width,0);return e.map(i=>({width:i.width/c,ink:i.ink}))}function Cn(t,n,r){let o=t.map((e,a)=>e.width*(1+n*.7*Math.sin(r*Math.PI*2*.12+a*1.9))),s=o.reduce((e,a)=>e+a,0);return t.map((e,a)=>({width:o[a]/s,ink:e.ink}))}function On(t,n,r){let o=Math.PI*2;return t.map((s,e)=>({amp:s.amp*(1+n*.8*Math.sin(r*o*.06*(e+1)*s.rate+s.phase*2)),phase:s.phase+n*2.5*Math.sin(r*o*.08*s.rate+s.phase)}))}function Nt(t){let n=le(ie(t,2)),r=Array.from({length:je},(s,e)=>({amp:(.3+.7*n())/(e+1)**.7,phase:n()*Math.PI*2,rate:(n()<.5?-1:1)*(.4+n())})),o=r.reduce((s,e)=>s+e.amp,0);return r.map(s=>({...s,amp:s.amp/o}))}function Fn(t,n){let r=[],o=0;for(let a of t)r.push(o+=a.width);let s=[],e=0;for(let a=0;a<n;a++){let c=a/n,i=(a+1)/n,u=-1,p=0,m=-1,b=0;for(;e<t.length-1&&r[e]<=c;)e++;for(let h=e;h<t.length;h++){let A=h===0?0:r[h-1];if(A>=i)break;let T=Math.min(i,r[h])-Math.max(c,A);if(T<=0)continue;let C=t[h].ink;C===u?p+=T:C===m?b+=T:T>p?(m=u,b=p,u=C,p=T):T>b&&(m=C,b=T)}b>p&&([u,p,m,b]=[m,b,u,p]),s.push({a:Math.max(0,u),b:m<0?Math.max(0,u):m,f:p+b>0?b/(p+b):0})}return s}var Bt=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,oe=1024,he=4,Nn=oe*he,Bn=(t,n)=>`#version 300 es
#define MODE ${t}
#define STEPPED ${n?1:0}
precision highp float;
precision highp int;

uniform vec2 uRes;
uniform float uDpr;
uniform float uScale;
uniform float uAngle;
uniform int uCross;
uniform float uWobble;
uniform int uLayer;
uniform float uRatio;
uniform float uShift;
uniform float uTurn;
uniform float uVeil;
uniform float uMorph;
uniform float uTime;
uniform vec2 uDrift[3];
uniform vec3 uInks[${I}];
uniform vec3 uGround;
uniform int uWave;
uniform int uMirror;
uniform int uThreads[3];
uniform highp sampler2D uThreadTex;
// Each strand's presence and width this frame, from elements.ts's strands():
// a row per family, a layer's three families together, and per family the
// index of the row's first strand and how many it holds.
uniform highp sampler2D uStrands;
uniform float uLo[3];
uniform int uCount[3];

out vec4 outColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;

vec3 ink(int i) { return uInks[i % ${I}]; }
vec3 dye(int c, int base) { return c >= ${I} ? uGround : ink(base + c); }

vec2 rot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// A strand of family k this frame: its presence and width.
vec2 strand(int k, float idx) {
  int j = clamp(int(idx - uLo[k]), 0, uCount[k] - 1);
  return texelFetch(uStrands, ivec2(j, uLayer * 3 + k), 0).rg;
}

// Each mode returns premultiplied colour and coverage.

// A sine, or a triangle wave through the same peaks.
float wave(float phase) {
  return uWave == 1 ? asin(sin(phase)) * 2.0 / PI : sin(phase);
}

// Distance from p to an axis-aligned segment, measured square, so a thick
// stroke along it has square ends and square corners.
float square(vec2 p, vec2 a, vec2 b) {
  vec2 e = abs(p - clamp(p, min(a, b), max(a, b)));
  return max(e.x, e.y);
}

// Distance from (x, v) to a stepped line centred on v = c: up at c + h for x
// in [0, 1), down at c - h for [1, 2), with square risers between. Measured to
// the path itself, so the risers are drawn as wide as the treads; offsetting
// the line across itself, as the smooth and zigzag waves do, would leave a gap
// at every riser.
float stepped(vec2 p, float c, float h) {
  float d = square(p, vec2(0.0, c + h), vec2(1.0, c + h));
  d = min(d, square(p, vec2(1.0, c - h), vec2(2.0, c - h)));
  d = min(d, square(p, vec2(0.0, c - h), vec2(0.0, c + h)));
  d = min(d, square(p, vec2(1.0, c - h), vec2(1.0, c + h)));
  return min(d, square(p, vec2(2.0, c - h), vec2(2.0, c + h)));
}

// The stepped family: the nearest of the three lines that can reach this point.
vec4 steps(vec2 q, vec2 n, vec2 tg, int k, int base, float t) {
  float h = uWobble * 0.35;
  float phase = (float(k) * 1.7 + uMorph * t * TAU * 0.25) / PI;
  float v = dot(q, n);
  vec2 p = vec2(mod(dot(q, tg) + phase, 2.0), v);
  float aa = length(fwidth(q)) * 0.7;
  float best = 0.0;
  int cls = 0;
  for (int m = -1; m <= 1; m++) {
    float idx = floor(v) + float(m);
    vec2 line = strand(k, idx);
    float d = stepped(p, idx + 0.5, h);
    float c = (1.0 - smoothstep(line.y * 0.5 - aa, line.y * 0.5 + aa, d)) * line.x * clamp(line.y * 0.5 / aa, 0.0, 1.0);
    if (c > best) {
      best = c;
      cls = int(mod(idx, 2.0));
    }
  }
  return vec4(ink(base + 2 * k + cls) * best, best);
}

vec4 lines(vec2 q, int base, float t) {
  vec4 o = vec4(0.0);
  for (int k = 0; k < 3; k++) {
    if (k >= uCross) break;
    float a = float(k) * PI / float(uCross);
    vec2 n = vec2(cos(a), sin(a));
    vec2 tg = vec2(-n.y, n.x);
#if STEPPED
    vec4 st = steps(q, n, tg, k, base, t);
    o = o * (1.0 - st.a) + st;
#else
    float along = mod(dot(q, tg), 2.0);
    float s = dot(q, n) + uWobble * 0.35 * wave(along * PI + float(k) * 1.7 + uMorph * t * TAU * 0.25);
    float idx = floor(s);
    int parity = int(mod(idx, 2.0));
    vec2 pw = strand(k, idx);
    float w = pw.y;
    float d = abs(fract(s) - 0.5);
    float aa = fwidth(s);
    // As for shapes: a line thinned to nothing takes its last hairline with it.
    float c = (1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, d)) * pw.x * clamp(w * 0.5 / aa, 0.0, 1.0);
    vec3 col = ink(base + 2 * k + parity);
    o = o * (1.0 - c) + vec4(col * c, c);
#endif
  }
  return o;
}

vec4 weave(vec2 q, int base, float t) {
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  int px = int(mod(cell.x, 2.0));
  int py = int(mod(cell.y, 2.0));
  vec2 pwx = strand(0, cell.x);
  vec2 pwy = strand(1, cell.y);
  float wx = pwx.y;
  float wy = pwy.y;
  vec2 aa = fwidth(q);
  float cWarp = (1.0 - smoothstep(wx * 0.5 - aa.x, wx * 0.5 + aa.x, abs(f.x))) * pwx.x;
  float cWeft = (1.0 - smoothstep(wy * 0.5 - aa.y, wy * 0.5 + aa.y, abs(f.y))) * pwy.x;
  float n = float(uCross);
  bool warpOver = mod(cell.x + cell.y, 2.0 * n) < n;
  // Rounded across its width, as a ribbon is.
  float sWarp = 0.72 + 0.28 * cos(PI * clamp(f.x / wx, -0.5, 0.5));
  float sWeft = 0.72 + 0.28 * cos(PI * clamp(f.y / wy, -0.5, 0.5));
  vec3 warpInk = ink(base + px) * sWarp;
  vec3 weftInk = ink(base + 2 + py) * sWeft;
  vec3 top = warpOver ? warpInk : weftInk;
  vec3 bottom = warpOver ? weftInk : warpInk;
  float cTop = warpOver ? cWarp : cWeft;
  float cBottom = warpOver ? cWeft : cWarp;
  // The ribbon underneath darkens where it passes under the one on top.
  float gap = warpOver ? abs(f.x) - wx * 0.5 : abs(f.y) - wy * 0.5;
  bottom *= 0.55 + 0.45 * smoothstep(0.0, 0.12, gap);
  vec4 o = vec4(bottom * cBottom, cBottom);
  return o * (1.0 - cTop) + vec4(top * cTop, cTop);
}

// Thread \`t\` of a sett of \`n\` threads a half, mirrored unless the sett is even,
// dyed as threadsOf dyed it.
vec3 thread(float t, int n, int base, int layer) {
  float fn = float(n);
  float period = uMirror == 1 ? 2.0 * fn : fn;
  int j = int(mod(t, period));
  if (j >= n) j = 2 * n - 1 - j;
  vec4 d = texelFetch(uThreadTex, ivec2(j % ${oe}, layer * ${he} + j / ${oe}), 0);
  return mix(dye(int(d.r * 255.0 + 0.5), base), dye(int(d.g * 255.0 + 0.5), base), d.b);
}

vec4 tartan(vec2 q, float s, int base, int layer) {
  int n = uThreads[layer];
  vec2 tq = q * float(n);
  vec2 tc = floor(tq);
  vec2 tf = fract(tq) - 0.5;
  vec3 warp = thread(tc.x, n, base, layer);
  vec3 weft = thread(tc.y, n, base, layer);
  // 2/2 twill: a thread shows for two crossings and hides for two, one step on per row.
  bool warpShows = mod(tc.x + tc.y, 4.0) < 2.0;
  float shade = 0.88 + 0.12 * cos(PI * (warpShows ? tf.x : tf.y));
  vec3 woven = (warpShows ? warp : weft) * shade;
  // Below a couple of device pixels a thread cannot be drawn; the eye mixes warp and weft.
  vec3 mixed = (warp + weft) * 0.5 * 0.94;
  return vec4(mix(mixed, woven, smoothstep(1.0, 2.5, s / float(n) * uDpr)), 1.0);
}

// One layer of lines, ribbons or tartan, premultiplied and veiled, blended
// over what the layers below left. Shapes are not drawn here: see SHAPE_*.
void main() {
  vec2 p = gl_FragCoord.xy / uDpr - uRes * 0.5;
  int i = uLayer;
  float fi = float(i);
  float s = uScale * pow(uRatio, fi);
  vec2 q = rot(p, -radians(uAngle + uTurn * fi)) / s + uDrift[i] + vec2(uShift * fi);
  int base = 2 * i;
#if MODE == 0
  vec4 o = lines(q, base, uTime);
#elif MODE == 1
  vec4 o = weave(q, base, uTime);
#else
  vec4 o = tartan(q, s, base, i);
#endif
  outColor = o * (i == 0 ? 1.0 : uVeil);
}`,In=`
uniform vec2 uShape[${je}];
uniform int uForm;
uniform float uWobble;
uniform float uSides;

// The amorphous outline at this moment arrives from shapeAt: an amplitude and a phase per harmonic.
float outline(float th) {
  float r = 0.0;
  for (int k = 0; k < ${je}; k++) r += uShape[k].x * sin(float(k + 1) * th + uShape[k].y);
  return clamp(r, -0.8, 1.0);
}

// The same seeded harmonics, folded \`n\` times round the centre: a rosette.
float motif(float th, float n) {
  float r = 0.0;
  float total = 0.0;
  for (int k = 0; k < 3; k++) {
    r += uShape[k].x * sin(float(k + 1) * n * th + uShape[k].y);
    total += abs(uShape[k].x);
  }
  return clamp(r / max(total, 1e-3), -0.8, 1.0);
}

// A shape's radius at angle th, as a share of its cell's half-width at weight 1.
// Every geometric form has its points at 1 and goes from a circle at wobble 0
// to its sharpest at 1.
float form(float th) {
  float n = uSides;
  if (uForm == 0) return 1.0 + uWobble * 0.9 * outline(th);
  if (uForm == 1) return 1.0;
  if (uForm == 5) return 1.0 + uWobble * 0.9 * motif(th, n);
  // One point straight up.
  float a = mod(th - PI * 0.5 + PI / n, TAU / n) - PI / n;
  if (uForm == 2) return mix(1.0, cos(PI / n) / cos(a), uWobble);
  if (uForm == 3) {
    // Straight edges from a point at radius 1 to a valley; at wobble 0 the
    // valley sits on the polygon's edge, so the star is the polygon.
    float inner = mix(cos(PI / n), 0.3, uWobble);
    vec2 p1 = vec2(1.0, 0.0);
    vec2 p2 = inner * vec2(cos(PI / n), sin(PI / n));
    vec2 u = vec2(cos(abs(a)), sin(abs(a)));
    vec2 dd = p2 - p1;
    return (p1.x * p2.y - p1.y * p2.x) / (u.x * dd.y - u.y * dd.x);
  }
  // Flower: rounded petals, pinched between.
  float depth = 0.7 * uWobble;
  return 1.0 - depth + depth * abs(cos(n * a * 0.5));
}
`,qt=`
uniform vec2 uRes;
uniform float uScale;
uniform float uAngle;
uniform float uPad;

vec4 place(vec2 q) {
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 p = q * uScale;
  return vec4(vec2(c * p.x - s * p.y, s * p.x + c * p.y) / (uRes * 0.5), 0.0, 1.0);
}`,Kt=`
uniform vec3 uInks[${I}];
uniform int uBase;
out vec4 outColor;
const float TAU = 6.28318530718;
const float PI = 3.14159265359;
vec3 ink(int i) { return uInks[i % ${I}]; }`,_n=`#version 300 es
precision highp float;
layout(location = 0) in vec3 aShape;
layout(location = 1) in vec3 aMore;
uniform float uReach;
out vec2 vQ;
flat out vec3 vShape;
flat out vec3 vMore;
${qt}

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vQ = aShape.xy + corner * (aShape.z * uReach + uPad);
  vShape = aShape;
  vMore = aMore;
  gl_Position = place(vQ);
}`,Dn=`#version 300 es
precision highp float;
precision highp int;
in vec2 vQ;
flat in vec3 vShape;
flat in vec3 vMore;
${Kt}
${In}

void main() {
  vec2 d = vQ - vShape.xy;
  float r = length(d);
  float aa = length(fwidth(vQ));
  float R = vShape.z * form(atan(d.y, d.x) + vMore.x);
  // The last term lets a shape shrinking to nothing take its last pixel with it:
  // at R = 0 the edge's antialiasing alone would still half-cover the centre.
  float c = (1.0 - smoothstep(R - aa, R + aa, r)) * vMore.y * clamp(R / aa, 0.0, 1.0);
  if (c <= 0.0) discard;
  gl_FragDepth = clamp(0.5 - 0.45 * (c + 0.001 * (R - r)), 0.0, 1.0);
  outColor = vec4(ink(uBase + int(vMore.z + 0.5)) * c, c);
}`,Hn=`#version 300 es
precision highp float;
layout(location = 0) in vec4 aA;
layout(location = 1) in float aInkA;
layout(location = 2) in vec4 aB;
layout(location = 3) in float aInkB;
out vec2 vQ;
flat out vec4 vA;
flat out vec4 vB;
flat out vec2 vInks;
${qt}

void main() {
  vec2 ba = aB.xy - aA.xy;
  float len = max(length(ba), 1e-4);
  vec2 u = ba / len;
  vec2 n = vec2(-u.y, u.x);
  float pad = max(aA.z, aB.z) + uPad;
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vQ = aA.xy + u * mix(-pad, len + pad, corner.x) + n * mix(-pad, pad, corner.y);
  vA = aA;
  vB = aB;
  vInks = vec2(aInkA, aInkB);
  gl_Position = place(vQ);
}`,Un=`#version 300 es
precision highp float;
precision highp int;
in vec2 vQ;
flat in vec4 vA;
flat in vec4 vB;
flat in vec2 vInks;
${Kt}

void main() {
  vec2 ba = vB.xy - vA.xy;
  float h = clamp(dot(vQ - vA.xy, ba) / dot(ba, ba), 0.0, 1.0);
  float r = mix(vA.z, vB.z, h);
  float d = length(vQ - vA.xy - ba * h) - r;
  float aa = length(fwidth(vQ));
  bool nearA = h < 0.5;
  float c = (1.0 - smoothstep(-aa, aa, d)) * (nearA ? vA.w : vB.w) * clamp(r / aa, 0.0, 1.0);
  if (c <= 0.0) discard;
  // Where links cross, the one covering most of the pixel wins, rather than
  // their sum: six meet under every shape, and summed they lit its centre.
  gl_FragDepth = 0.95 - 0.04 * c;
  outColor = vec4(ink(uBase + int((nearA ? vInks.x : vInks.y) + 0.5)) * c, c);
}`,qn=`#version 300 es
precision highp float;
uniform highp sampler2D uLayerTex;
uniform highp sampler2D uLinkTex;
uniform float uVeil;
out vec4 outColor;
void main() {
  vec4 shapes = texelFetch(uLayerTex, ivec2(gl_FragCoord.xy), 0);
  vec4 links = texelFetch(uLinkTex, ivec2(gl_FragCoord.xy), 0);
  outColor = (shapes + links * (1.0 - shapes.a)) * uVeil;
}`;function It(t,n,r){let o=t.createShader(n);if(t.shaderSource(o,r),t.compileShader(o),!t.getShaderParameter(o,t.COMPILE_STATUS))throw new Error(`patterns: shader failed to compile
${t.getShaderInfoLog(o)}`);return o}function Te(t,n,r,o,s){let e=Ue(t,n,"scene");return e?pt(r,o,dt(e,0,s)):r}function _t(t,n){let{angle:r,shift:o,hue:s,weight:e,presence:a}=t;return{angle:Te(t,t.angleBy,r,t.angleTo,n),shift:Te(t,t.shiftBy,o,t.shiftTo,n),hue:De(Te(t,t.hueBy,s,t.hueTo,n)),weight:Te(t,t.weightBy,e,t.weightTo,n),presence:Te(t,t.presenceBy,a,t.presenceTo,n)}}function Dt(t,n){return n===0||t.upper==="same"?t.mode:t.upper}function Kn(t,n){let r=t.scale*t.ratio**n;return Math.min(Nn,Math.max(1,Math.round(r/t.thread)))}var Ht=[.35,2.45,4.4];function Wt(t,n){let r=lt(t,"patterns"),o=document.createElement("canvas"),s=o.getContext("webgl2",{antialias:!1,alpha:!1,preserveDrawingBuffer:!1});if(!s)throw new Error("patterns: no webgl2 context");let e=s;function a(d,f,w){let y=e.createProgram();if(e.attachShader(y,It(e,e.VERTEX_SHADER,d)),e.attachShader(y,It(e,e.FRAGMENT_SHADER,f)),e.linkProgram(y),!e.getProgramParameter(y,e.LINK_STATUS))throw new Error(`patterns: program failed to link
${e.getProgramInfoLog(y)}`);let x=Object.fromEntries(w.map(O=>[O,e.getUniformLocation(y,O)]));return{program:y,at:x}}let c=["uRes","uDpr","uScale","uAngle","uCross","uWobble","uLayer","uRatio","uShift","uTurn","uVeil","uMorph","uTime","uDrift","uInks","uGround","uWave","uMirror","uThreads","uThreadTex","uStrands","uLo","uCount"],i=new Map;function u(d,f){let w=d==="lines"&&f,y=`${d} ${w}`,x=i.get(y);return x||(x=a(Bt,Bn($e.indexOf(d),w),c),i.set(y,x)),x}let p=["uRes","uScale","uAngle","uPad","uInks","uBase"],m=a(_n,Dn,[...p,"uReach","uShape","uForm","uWobble","uSides"]),b=a(Hn,Un,p),h=a(Bt,qn,["uLayerTex","uLinkTex","uVeil"]),A=e.createVertexArray(),T=e.createBuffer(),C=e.createVertexArray();e.bindVertexArray(C),e.bindBuffer(e.ARRAY_BUFFER,T),F(0,3,te,0),F(1,3,te,3);let W=e.createBuffer(),_=e.createVertexArray();e.bindVertexArray(_),e.bindBuffer(e.ARRAY_BUFFER,W),F(0,4,Q,0),F(1,1,Q,4),F(2,4,Q,5),F(3,1,Q,9),e.bindVertexArray(null);function F(d,f,w,y){e.enableVertexAttribArray(d),e.vertexAttribPointer(d,f,e.FLOAT,!1,w*4,y*4),e.vertexAttribDivisor(d,1)}let j=e.createTexture(),$=e.createTexture(),M=e.createRenderbuffer(),Z=e.createFramebuffer(),fe=e.createFramebuffer();function v(){e.bindRenderbuffer(e.RENDERBUFFER,M),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT24,o.width,o.height);for(let[d,f]of[[j,Z],[$,fe]])e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,d),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,o.width,o.height,0,e.RGBA,e.UNSIGNED_BYTE,null),e.bindFramebuffer(e.FRAMEBUFFER,f),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,d,0),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,M);e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null)}let R=e.createTexture(),E=new Uint8Array(oe*he*3*4);e.bindTexture(e.TEXTURE_2D,R),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,oe,he*3,0,e.RGBA,e.UNSIGNED_BYTE,E);let P=e.createTexture(),Y=new Float32Array(Oe*2);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,P),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texImage2D(e.TEXTURE_2D,0,e.RG32F,Oe,9,0,e.RG,e.FLOAT,null),e.activeTexture(e.TEXTURE0);let l=n,N=0,D=0,q=1,H=0,G=0,V=0,z=[[0,0],[0,0],[0,0]],ge=d=>Ln(d.seed,d.stripes,d.sett,d.harmony==="accent"),X=ge(l),Ye=Nt(l.seed),K=_t(l,G),U=Ct({...l,hue:K.hue},V),be=[0,0,0],Me=[void 0,void 0,void 0],J=rt({clamp:.1,step:d=>Je(d*l.timescale*Et),draw:Xt});function Je(d){H+=d*l.evolve,G+=d,V=(V+d*l.spin)%360;for(let f=0;f<3;f++){let w=l.scale*l.ratio**f,y=l.drift*d/w,x=z[f];x[0]+=Math.cos(Ht[f])*y,x[1]+=Math.sin(Ht[f])*y}}function Ze(){({width:N,height:D,dpr:q}=ct(t)),o.width=t.width,o.height=t.height,v()}function Gt(){let d=Cn(X,l.morph,H);be=[0,1,2].map(f=>f<l.layers&&Dt(l,f)==="tartan"?Kn(l,f):0),!be.every(f=>f===0)&&(be.forEach((f,w)=>{if(f===0)return;let y=w*he*oe*4;Fn(d,f).forEach((x,O)=>{let g=y+O*4;E[g]=x.a,E[g+1]=x.b,E[g+2]=Math.round(x.f*255)})}),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,R),e.texSubImage2D(e.TEXTURE_2D,0,0,0,oe,he*3,e.RGBA,e.UNSIGNED_BYTE,E))}function Vt(){let d=(f,w,y,x,O)=>{let g=Ue(l,f,w);return{voice:!g||w==="scene"?0:w==="ink"?1:2,value:O,osc:g&&{shape:g.shape,period:g.period,spread:g.spread},ends:[y,x]}};return[d(l.presenceBy,l.presencePer,l.presence,l.presenceTo,K.presence),d(l.weightBy,l.weightPer,l.weight,l.weightTo,K.weight)]}function zt(d){if(d==="weave")return[0,1.3].map((w,y)=>({across:y===0?[1,0]:[0,1],slack:0,swell:{depth:.6,rate:.15,phase:w,least:.02,most:1}}));let f=l.wave==="steps"?1:l.wobble*.35;return Array.from({length:l.cross},(w,y)=>{let x=y*Math.PI/l.cross;return{across:[Math.cos(x),Math.sin(x)],slack:f,swell:{depth:.9,rate:.2,phase:y*2.1,least:0,most:.98}}})}function Xt(){K=_t(l,G),U=Ct({...l,hue:K.hue},V);let d=Vt(),f=l.weightBy==="slider"?l.weight:Math.max(l.weight,l.weightTo);e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,o.width,o.height),e.disable(e.DEPTH_TEST),e.depthMask(!1),e.clearColor(U.ground[0],U.ground[1],U.ground[2],1),e.clear(e.COLOR_BUFFER_BIT),Gt();let w=new Set,y=g=>{if(e.useProgram(g.program),w.has(g))return;w.add(g);let{at:k}=g;e.uniform1i(k.uThreadTex,0),e.uniform1i(k.uStrands,3),e.uniform1iv(k.uThreads,be),e.uniform2f(k.uRes,N,D),e.uniform1f(k.uDpr,q),e.uniform1f(k.uScale,l.scale),e.uniform1f(k.uAngle,K.angle),e.uniform1i(k.uCross,l.cross),e.uniform1f(k.uWobble,l.wobble),e.uniform1f(k.uRatio,l.ratio),e.uniform1f(k.uShift,K.shift),e.uniform1f(k.uTurn,l.turn),e.uniform1f(k.uVeil,l.veil),e.uniform1f(k.uMorph,l.morph),e.uniform1f(k.uTime,H),e.uniform2fv(k.uDrift,z.flat()),e.uniform3fv(k.uInks,U.inks.flat()),e.uniform3fv(k.uGround,U.ground),e.uniform1i(k.uWave,Ge.indexOf(l.wave)),e.uniform1i(k.uMirror,l.sett==="even"?0:1)},x={lattice:l.lattice,vary:l.vary,links:l.links,gears:l.form==="polygon"||l.form==="star"||l.form==="flower",morph:l.morph,time:H,oscTime:G,presence:d[0],weight:d[1],hold:l.hold,full:f,reach:(l.form==="blob"||l.form==="motif"?1+.9*l.wobble:1)*1.001},O=On(Ye,l.morph,H).flatMap(g=>[g.amp,g.phase]);for(let g=0;g<l.layers;g++){let k=g===0?1:l.veil;e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA);let S=Dt(l,g),B=l.scale*l.ratio**g,ee=z[g],ye={width:N,height:D,scale:B,angle:(K.angle+l.turn*g)*Math.PI/180,origin:[ee[0]+K.shift*g,ee[1]+K.shift*g]};if(S!=="blobs"){let se=u(S,l.wave==="steps");if(y(se),S!=="tartan"){let we=zt(S).map((xe,tt)=>{let nt=mt(x,ye,tt,xe,Y);return e.activeTexture(e.TEXTURE3),e.texSubImage2D(e.TEXTURE_2D,0,0,g*3+tt,nt.count,1,e.RG,e.FLOAT,Y),nt});e.uniform1fv(se.at.uLo,[0,1,2].map(xe=>we[xe]?.lo??0)),e.uniform1iv(se.at.uCount,[0,1,2].map(xe=>we[xe]?.count??1)),e.activeTexture(e.TEXTURE0)}e.uniform1i(se.at.uLayer,g),e.bindVertexArray(A),e.drawArrays(e.TRIANGLES,0,3),Me[g]=void 0;continue}let ae=ht(x,ye,Me[g]);Me[g]=ae,jt(ae,g,B,O,x.reach),e.bindFramebuffer(e.FRAMEBUFFER,null),e.useProgram(h.program),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,j),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,$),e.activeTexture(e.TEXTURE0),e.uniform1i(h.at.uLayerTex,1),e.uniform1i(h.at.uLinkTex,2),e.uniform1f(h.at.uVeil,k),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.bindVertexArray(A),e.drawArrays(e.TRIANGLES,0,3)}e.disable(e.BLEND),e.bindVertexArray(null),r.setTransform(1,0,0,1,0,0),r.drawImage(o,0,0),l.swatches&&Qt()}function jt(d,f,w,y,x){let O=S=>{e.bindFramebuffer(e.FRAMEBUFFER,S),e.depthMask(!0),e.clearColor(0,0,0,0),e.clearDepth(1),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT)};e.enable(e.DEPTH_TEST),e.depthFunc(e.LESS),e.disable(e.BLEND);let g=(K.angle+l.turn*f)*Math.PI/180,k=S=>{e.uniform2f(S.uRes,N,D),e.uniform1f(S.uScale,w),e.uniform1f(S.uAngle,g),e.uniform1f(S.uPad,2/w),e.uniform3fv(S.uInks,U.inks.flat()),e.uniform1i(S.uBase,2*f)};if(O(fe),d.linkCount>0){let S=b.at;e.useProgram(b.program),k(S),e.bindVertexArray(_),e.bindBuffer(e.ARRAY_BUFFER,W),e.bufferData(e.ARRAY_BUFFER,d.links.subarray(0,d.linkCount*Q),e.STREAM_DRAW),e.drawArraysInstanced(e.TRIANGLE_STRIP,0,4,d.linkCount)}if(O(Z),d.shapeCount>0){let S=m.at;e.useProgram(m.program),k(S),e.uniform1f(S.uReach,x),e.uniform2fv(S.uShape,y),e.uniform1i(S.uForm,Ve.indexOf(l.form)),e.uniform1f(S.uWobble,l.wobble),e.uniform1f(S.uSides,l.sides),e.bindVertexArray(C),e.bindBuffer(e.ARRAY_BUFFER,T),e.bufferData(e.ARRAY_BUFFER,d.shapes.subarray(0,d.shapeCount*te),e.STREAM_DRAW),e.drawArraysInstanced(e.TRIANGLE_STRIP,0,4,d.shapeCount)}e.disable(e.DEPTH_TEST),e.depthMask(!1)}function Qt(){let w=[U.ground,...U.inks],y=w.length*26+(w.length-1)*6,x=(N-y)/2,O=D-26-22;r.setTransform(q,0,0,q,0,0),r.lineWidth=1,r.strokeStyle="rgb(128 128 128 / 60%)",w.forEach((g,k)=>{let S=x+k*32+(k>0?6:0);r.fillStyle=Xe(g),r.fillRect(S,O,26,26),r.strokeRect(S+.5,O+.5,25,25)})}function et(){Ze(),J.repaint()}function Yt(){let f=Math.max(1,Math.round(320*t.height/Math.max(1,t.width))),w=document.createElement("canvas");w.width=320,w.height=f;let y=w.getContext("2d");y.imageSmoothingEnabled=!1,y.drawImage(t,0,0,320,f);let{data:x}=y.getImageData(0,0,320,f),O=[U.ground,...U.inks].map(B=>B.map(ee=>ee*255)),g=new Array(O.length).fill(0);for(let B=0;B<x.length;B+=4){let ee=0,ye=1/0;O.forEach((ae,se)=>{let we=(x[B]-ae[0])**2+(x[B+1]-ae[1])**2+(x[B+2]-ae[2])**2;we<ye&&(ye=we,ee=se)}),g[ee]++}let k=320*f,S=g.map(B=>Math.round(B/k*1e3)/1e3);return{ground:S[0],inks:S.slice(1),seen:S.slice(1).filter(B=>B>.01).length}}return Ze(),window.addEventListener("resize",et),{start:()=>J.start(),stop(){J.stop(),window.removeEventListener("resize",et),e.getExtension("WEBGL_lose_context")?.loseContext()},setPaused:d=>J.setHeld(d),setSettings(d){X=ge(d),Ye=Nt(d.seed),l=d,J.repaint()},settle(d){Je(d),J.repaint()},clear(){H=0,G=0,V=0;for(let d of z)d.fill(0);J.repaint()},stats(){return{mode:l.mode,layers:l.layers,size:{width:N,height:D,dpr:q},fps:Math.round(J.fps()),clock:{evolve:H,osc:G,turn:V,drift:z.map(d=>d.map(f=>Math.round(f*1e3)/1e3))},live:K,palette:{ground:Xe(U.ground),inks:U.inks.map(Xe)},sett:X,threads:be,elements:Me.map(d=>d&&{shapes:d.shapeCount,links:d.linkCount,tooFine:d.tooFine}),measured:Yt()}}}}function $t(t){let n=Re(ze,t);if(!n)throw new Error(`patterns: unreadable scene ${JSON.stringify(t.slice(0,24))}`);return Fe(n)}function Wn(t,n){let r=Wt(t,n);return r.start(),{setSettings:r.setSettings,setPaused:r.setPaused,stats:r.stats,destroy:r.stop,verbs:{settle:o=>r.settle(ot(o)),clear:()=>r.clear()}}}function Qr(t,n,r={}){let o=Wn(t,$t(n));return{setScene:s=>o.setSettings($t(s)),setPaused:o.setPaused,stats:o.stats,destroy:o.destroy}}export{Qr as mount,Wn as start};
