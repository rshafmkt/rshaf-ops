// ── HOME (SUPER) ──
var MOD_GROUPS=[
  ['التشغيل اليومي',['ops_tasks','branch_ops','calendar','daily','visits','tasks','requests','equipment','ops_kpi','licenses','app_stock']],
  ['الفريق',['org','team_tasks','circulars','manual','emp_board','employees','emp_data','audit','attendance','issues','whatsapp','housing']],
  ['الفروع والجودة',['lab']],
  ['التسويق',['mkt_dash','budget','complaints','advertisers']],
  ['المبيعات والمكافآت',['sales_target','bonus','monthly_review','pdf_records']]
];
function modIco(id,fallback){return (window.rsIcon&&RS_ICONS[id])?rsIcon(id,22):(fallback||'');}
function _modCard(m,k){
  return '<div class="mcard rs-in" style="--i:'+k+'"'+(m.id==='licenses'||m.id==='requests'?' data-sec="'+m.id+'"':'')+' onclick="modClick(\''+m.id+'\',\''+m.n+'\',\''+m.i+'\')"><div class="mico">'+modIco(m.id,m.i)+'</div><div class="mname">'+esc(m.n)+'</div></div>';
}
function buildHome(){
  // المجموعات والأسماء والمخفي من js/struct.js. تقييمات الموظفين والفروع في الإعدادات ← الفريق (UX_NOHOME)
  var byId={},k=0,h='';MODS.forEach(function(m){byId[m.id]=m;});
  var sp={leaves:function(){return '<div class="mcard rs-in" style="--i:'+(k++)+'" data-sec="leaves" onclick="initLeavesAdmin()"><div class="mico">'+modIco('leaves','🌴')+'</div><div class="mname">'+esc(uxName('leaves',UX_SP.leaves))+'</div></div>';},
    visit_notes:function(){return '<div class="mcard rs-in" style="--i:'+(k++)+'" onclick="UX.next=\'visit_notes\';go(\'pg-supnotes\');initSupNotesPage();"><div class="mico">'+modIco('visit_notes','📝')+'</div><div class="mname">'+esc(uxName('visit_notes',UX_SP.visit_notes))+'</div></div>';},
    settings:function(){return '<div class="mcard mcard-set rs-in" style="--i:'+(k++)+'" onclick="openSettings()"><div class="mico">'+modIco('settings','⚙️')+'</div><div class="mname">'+esc(uxName('settings',UX_SP.settings))+'</div></div>';}};
  uxGroups().forEach(function(g){
    var c=g.m.filter(function(id){return !uxHidden(id)&&(byId[id]||sp[id]);}).map(function(id){return sp[id]?sp[id]():_modCard(byId[id],k++);}).join('');
    // hk-slot: ملخص المجموعة (js/homekpi.js)، يتعبّى بعد ما توصل البيانات
    if(c)h+='<section class="mgroup"><div class="mgroup-h">'+esc(g.n)+'</div><div class="hk-slot" data-g="'+UI.attr(g.id)+'"></div><div class="mgrid">'+c+'</div></section>';
  });
  h+=UI.btn({label:'تعديل الأيقونات والأسماء',icon:'edit',variant:'ghost',block:true,onclick:'uxOpen()'});
  if(window.hkSettings)h+=UI.btn({label:'تخصيص الملخص',icon:'edit',variant:'ghost',block:true,onclick:'hkSettings()'});
  var el=document.getElementById('mgrid');el.innerHTML=h;el.style.display='block';
  setTimeout(function(){if(typeof _lvAdminBadge==='function')_lvAdminBadge();if(window.calHomeAlert)calHomeAlert();if(window.ibStart)ibStart();if(window.nfHomeAlert)nfHomeAlert();if(window.recGenerate)recGenerate();if(window.mlLoad)mlLoad();if(window.hkPaint)hkPaint();},300);
  var d=document.getElementById('home-date');
  if(d){try{d.textContent=new Date().toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Riyadh'});}catch(e){}}
}
// الوضع الداكن / الفاتح
function rsThemeIcon(){var dark=document.documentElement.getAttribute('data-theme')==='dark';document.querySelectorAll('.theme-btn').forEach(function(b){b.innerHTML=window.rsIcon?rsIcon(dark?'sun':'moon',19):(dark?'☀':'☾');});
  var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?'#0B1524':'#003B72');}
function rsToggleTheme(){var r=document.documentElement,t=r.getAttribute('data-theme')==='dark'?'light':'dark';
  var apply=function(){r.setAttribute('data-theme',t);try{localStorage.setItem('rs_theme',t);}catch(e){}rsThemeIcon();};
  if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)rsTransition(apply);else apply();}
document.addEventListener('DOMContentLoaded',rsThemeIcon);
document.addEventListener('DOMContentLoaded',function(){if(window.rsApplyLang)rsApplyLang();});
