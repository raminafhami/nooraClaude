# BPMN

فایل‌های BPMN فرایندها این‌جا نگه داشته می‌شوند و با `POST /process-definitions/upload-bpmn` (فیلد `file`) بارگذاری می‌شوند. خود XML بعد از تبدیل در پایگاه ذخیره نمی‌شود.

`qazvin-sampling.bpmn` فرایند `QazvinSampling` است و فقط یک وظیفهٔ کاربر با شناسهٔ `QazvinSamplingForm` دارد. شمارهٔ پرونده از شاخص `qazvin-sampling` ساخته می‌شود (همان مدل `indicators` بقیهٔ فرایندها). `candidateStarterGroups`: `branch-admin`, `branch-manager`, `sampling-officer`, `surveyors` (نقش‌های سیستم در `seeder-data.ts`؛ نام‌ها ثابت‌اند).
