// كل براند له شيته وسكربته (AdvertiserCodes.gs) ورابط Web app لحاله. api فاضي = صفحة البراند مقفلة، والتجربة من ?demo=1
// رابط الصفحة: رشف ads/ ، آرميما ads/?b=rmima ، بيرك ads/?b=perk
// howto = ملف فيديو شرح إضافة الرصيد داخل ads/ (و howtoPoster صورته). بدونه ما يظهر للمعلن
// proof = وش يصوّر المعلن يوم يوصل. بيرك مطبخ سحابي يطلع من فروع رشف، فما له لوحة
window.ADS_BRANDS = {
  rshaf: { name: 'رشف', logo: 'rshaf.png', color: '#003B72', dark: '#002A52', tint: '#FDE7D3', ring: '#C6D7EB', proof: 'لوحة الفرع أو شعار رشف',
    api: 'https://script.google.com/macros/s/AKfycbzQ-vcUhwthoxID8d129gG_-neAHDjzFn2KKsuCwYu555cjFPvqJxBDJXQQ5Z8tL5FNNA/exec' },
  rmima: { name: 'آرميما', logo: 'rmima.png', color: '#D34227', dark: '#9E2D17', tint: '#FBE8E2', ring: '#F3C6BA', proof: 'لوحة الفرع أو شعار آرميما',
    api: 'https://script.google.com/macros/s/AKfycbwkpku6__rTyhwhj9QyHBk4r6E9WPUgnKT5A_QeMSHVP5CesnvcBnGSQVAPtuff0r_l/exec' },
  perk: { name: 'بيرك', logo: 'perk.png', color: '#3E2744', dark: '#2B1930', tint: '#F0E8F2', ring: '#D6C5DB', proof: 'كوب أو كيس عليه شعار بيرك، أو لوحة الفرع', api: '' }
};
