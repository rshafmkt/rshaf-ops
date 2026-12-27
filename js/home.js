// ── HOME (SUPER) ──
var MOD_GROUPS=[
  ['التشغيل اليومي',['ops_tasks','branch_ops','income','calendar','daily','visits','tasks','requests','purchasing','equipment','ops_kpi','licenses','app_stock']],
  ['الفريق',['org','team_tasks','circulars','manual','emp_board','employees','emp_data','audit','attendance','issues','whatsapp','housing']],
  ['الفروع والجودة',['inv_reports','lab','warehouse']],
  ['التسويق',['mkt_dash','budget','complaints','advertisers']],
  ['المبيعات والمكافآت',['sales_target','bonus','monthly_review','pdf_records']]
];
function modIco(id,fallback){return (window.rsIcon&&RS_ICONS[id])?rsIcon(id,22):(fallback||'');}
function _modCard(m,k){
  return '<div class="mcard rs-in" style="--i:'+k+'"'+(m.id==='licenses'||m.id==='requests'?' data-sec="'+m.id+'"':'')+' onclick="modClick(\''+m.id+'\',\''+m.n+'\',\''+m.i+'\')"><div class="mico">'+modIco(m.id,m.i)+'</div><div class="mname">'+m.n+'</div></div>';
}
function buildHome(){
  var byId={},used={},k=0,h='';MODS.forEach(function(m){byId[m.id]=m;});
  MOD_GROUPS.forEach(function(g){
    var ms=g[1].map(function(id){return byId[id];}).filter(Boolean);if(!ms.length)return;
    h+='<section class="mgroup"><div class="mgroup-h">'+g[0]+'</div><div class="mgrid">'+ms.map(function(m){used[m.id]=1;return _modCard(m,k++);}).join('')+'</div></section>';
  });
  // تقييمات الموظفين والفروع انتقلت للإعدادات ← الفريق
  var rest=MODS.filter(function(m){return !used[m.id]&&m.id!=='emp_rating'&&m.id!=='branch_rate'&&m.id!=='purchasing_mgr'&&m.id!=='calendar_edit'&&m.id!=='push_try'&&m.id!=='att_all';});
  h+='<section class="mgroup"><div class="mgroup-h">الإدارة</div><div class="mgrid">'+rest.map(function(m){return _modCard(m,k++);}).join('')+
    '<div class="mcard rs-in" style="--i:'+(k++)+'" data-sec="leaves" onclick="initLeavesAdmin()"><div class="mico">'+modIco('leaves','🌴')+'</div><div class="mname">إجازات الموظفين</div></div>'+
    '<div class="mcard rs-in" style="--i:'+(k++)+'" onclick="go(\'pg-supnotes\');initSupNotesPage();"><div class="mico">'+modIco('visit_notes','📝')+'</div><div class="mname">ملاحظات المشرف</div></div>'+
    '<div class="mcard mcard-set rs-in" style="--i:'+(k++)+'" onclick="openSettings()"><div class="mico">'+modIco('settings','⚙️')+'</div><div class="mname">الإعدادات</div></div></div></section>';
  var el=document.getElementById('mgrid');el.innerHTML=h;el.style.display='block';
  setTimeout(function(){if(typeof _lvAdminBadge==='function')_lvAdminBadge();if(window.calHomeAlert)calHomeAlert();if(window.ibStart)ibStart();if(window.nfHomeAlert)nfHomeAlert();if(window.recGenerate)recGenerate();if(window.mlLoad)mlLoad();},300);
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
