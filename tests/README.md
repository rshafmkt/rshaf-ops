# الاختبارات

كلها مرة واحدة (وهي نفسها في CI، `.github/workflows/tests.yml`):

```
for t in tests/*.test.mjs; do [ $t = tests/rules.test.mjs ] || node "$t" || echo FAIL $t; done
```

# اختبار قواعد الأمان

يشغّل قواعد `firestore.rules` على Firebase emulator (بدون أي اتصال بالقاعدة الحقيقية) ويجرّب صلاحيات كل دور وقسم.

```
npm i firebase-tools @firebase/rules-unit-testing firebase
npx firebase emulators:exec --only firestore --project demo-rshaf "node tests/rules.test.mjs firestore.rules"
```

## اختبار أكواد المعلنين

```
node tests/ads.test.mjs
```

## اختبار تحليل التسويق

```
node tests/mkt.test.mjs
```

## اختبار تكرار التقويم

```
node tests/cal.test.mjs
```

## اختبار تقارير المخزون

```
node tests/inv.test.mjs
```

## اختبار تعديل الفرع

```
node tests/visits.test.mjs
```


## اختبار دليل التشغيل

```
node tests/manual.test.mjs
```

## تصليح أعطال 24 ديسمبر

```bash
node tests/faults.test.mjs
```

## اختبار الهيكلة وروابط المواقع

```
node tests/org.test.mjs
```

## اختبار الحضور بدون صورة

```
node tests/att.test.mjs
```

## اختبار الدخول بقفل الجوال

```
node tests/biologin.test.mjs
```
صفحة التجربة: `trial/` تفتح ملفات النظام الحالية على بيانات وهمية داخل الصفحة.

## اختبار كلمة السر اللي يكتبها المدير

```
node tests/passcode.test.mjs
```

## اختبار نقاط زيارات المدير (الردود والخصم)

```
node tests/avpoints.test.mjs
```

## اختبار الهيكلة وتعديل الأيقونات

```
node tests/struct.test.mjs
```

## اختبار رصيد الإجازات

```
node tests/leavebal.test.mjs
```

## اختبار فرع وشفت الموظفين

```
node tests/empbranch.test.mjs
```

## اختبار الأدوار والصلاحيات

```
node tests/userroles.test.mjs
```

## اختبار الخروج النهائي وموظفين مدير التشغيل

```
node tests/finalexit.test.mjs
```

## السحب ما يضيّع بيانات (js/sheet.js)
```
node tests/sheet.test.mjs
```

## اختبار بنود نماذج التقييم
```
node tests/evalforms.test.mjs
## اختبار ملخص الرئيسية (js/homekpi.js)
قسم «المالية» يُضاف مرة واحدة، ومؤشر القسم ينتقل مع مجموعته، والإخفاء، وطريقة ظهور مهام الفروع لكل نوع وموظف، واسم القسم على التنبيه، وفترات المبيعات ومقارناتها.
```
node tests/homekpi.test.mjs
```
## اختبار تمييز العدد (arC في js/ui.js)
كتابة العدد مع المعدود: يوم واحد، يومان أو يومين، 5 أيام، 12 يوماً، 100 يوم. وكل كلمة مستخدمة مع arC في الكود موجودة في القائمة.
```
node tests/arcount.test.mjs
```
## اختبار قائمة ملفات التطبيق (index.html و sw.js)
```
node tests/shell.test.mjs
```

## مقارنة صلاحيات كل دور بين ملفي قواعد، وتجربة الاسترجاع (على المحاكي)
```
node tests/access.emu.mjs <old.rules> firestore.rules
node tests/restore.emu.mjs .
```

## أسماء المجموعات في قواعد الأمان

يتأكد أن كل مجموعة يستخدمها النظام أو السكربت مذكورة بالاسم في `firestore.rules` (`known` و`integCol`)، وأن المجموعة غير المذكورة مقفلة. بدون محاكي:

```bash
node tests/rulescols.test.mjs
```

## حسابات الفروع وكلمة السر الحالية

يتأكد أن كلمة الشفت الجديدة (والدخول العام للفرع) تُكتب في `shiftPin10`، وأن الحساب بكلمة قديمة تظهر له رسالة واضحة عند الدخول:

```bash
node tests/shiftpin.test.mjs
```

## توليد كلمات جديدة لكل الشفتات القديمة

يتأكد أن الزر يولّد كلمة من 10 أرقام لكل شفت كلمته قديمة فقط، ولا يحذف شفتاً ولا فرعاً، وأن الشفت الموقوف يبقى موقوفاً، وأن فشل شفت لا يوقف الباقي:

```bash
node tests/shiftpins.test.mjs
```

## إسناد المهام بين زملاء القسم (نسخة 107)

```
node tests/teampeer.test.mjs
```

ويشمل (نسخة 110): الموظف الذي أسند المهمة يعدّلها ما دامت «جديدة»، واختيار البراند في مهمة التقويم، وفلتر البراند على المهام. والصلاحية نفسها على المحاكي في `tests/rules.test.mjs` (110-1 إلى 110-25). ونسخة 111: يحذفها وهي «جديدة» (111-1 إلى 111-11)، ولون البراند على المهمة في التقويم، والضغط عليها يفتحها هي. ونسخة 112: «تم الإنجاز» يرسل المهمة للمراجعة بدون مرفق إجباري، وللمسؤول عنها فقط، وشريط التقويم في الرئيسية لا يتكرر، ومهمة التقويم تقبل التسليم في اليوم نفسه.

## مسار الإجازات، ونقل بيانات النظام السابق (نسخة 108)

```
node tests/leaveclash.test.mjs
node tests/prevdata.test.mjs
```

ويشمل (نسخة 113): موظفو الفروع في ملف النقل نفسه (مشرف الفرع بعد النقل، والشفت، والمعمل، والسائقون، وعدم التكرار)، وزيارات الجودة لكل شفت، والفرع المكتوب باسمين.

ويشمل (نسخة 114): موظفو الفرع ينتقلون معه إلى مشرفه، واختلاف ترتيب الحقول بين قراءتين لا يُعدّ تغييراً.
