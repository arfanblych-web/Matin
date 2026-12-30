# پیام‌رسان متین 💙
وب‌اپلیکیشن فارسی و RTL با میزبانی GitHub Pages و بک‌اند Supabase؛ همراه حالت نمایشی localStorage.

## امکانات
- ورود و ثبت‌نام ایمیلی، پروفایل و نام کاربری یکتا
- گفتگوهای خصوصی و ساخت گروه با فهرست اعضا
- پیام‌رسانی آنلاین با Supabase Realtime، نشانگر تایپ و رسید خواندن
- پاسخ، ویرایش و حذف پیام‌های خود
- پیوست فایل با محدودیت نوع و حجم
- حالت شب، طراحی واکنش‌گرا و PWA
- حالت نمایشی بدون نیاز به سرور

## راه‌اندازی Supabase
1. در supabase.com یک پروژه بسازید.
2. از Project Settings → API مقدار Project URL و کلید anon/publishable را بردارید.
3. در SQL Editor فایل supabase/schema.sql را کامل اجرا کنید.
4. در Authentication → URL Configuration نشانی GitHub Pages را به Site URL و Redirect URLs اضافه کنید.
5. هرگز service_role را در مرورگر قرار ندهید.

## تنظیم برنامه
1. config.example.js را به config.js کپی کنید.
2. مقدار SUPABASE_URL و SUPABASE_ANON_KEY را با اطلاعات پروژه جایگزین کنید.
3. config.js را commit نکنید. فقط کلید anon/publishable در کلاینت مجاز است؛ امنیت داده‌ها باید با RLS باشد.

نمونه:
    window.MATIN_CONFIG = { SUPABASE_URL: "https://PROJECT.supabase.co", SUPABASE_ANON_KEY: "YOUR_ANON_KEY" };

## GitHub Pages
در مخزن به Settings → Pages بروید، Deploy from a branch را انتخاب کنید، شاخه main و پوشه /(root) را ذخیره کنید. پس از انتشار نشانی نمایش‌داده‌شده را باز کنید.

## اجرای محلی
با افزونه Live Server یا یک وب‌سرور استاتیک اجرا کنید؛ بازکردن مستقیم فایل با file:// به علت ES Modules مناسب نیست.

## حالت نمایشی
بدون config.js روی «ورود به حالت نمایشی» بزنید. داده‌ها فقط در localStorage همان مرورگر ذخیره می‌شوند.

## امنیت و محدودیت نسخه اولیه
متن پیام‌ها با textContent نمایش داده می‌شود و برای متن کاربران innerHTML استفاده نشده است. RLS برای جداول اصلی فعال است. این نسخه اسکلت کاربردی اولیه است؛ نشانگر تایپ و رسید خواندن کامل، گروه‌سازی/دعوت اعضا، بازیابی رمز و گردش کامل دسترسی فایل‌های خصوصی نیازمند تکمیل مرحله بعد هستند. فایل‌های خصوصی باید با signed URL و سیاست عضویت گفتگو عرضه شوند.
