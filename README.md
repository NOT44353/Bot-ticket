# บอทช่วยกดบัตรคอนเสิร์ต All Ticket

สคริปต์กึ่งอัตโนมัติสำหรับช่วยซื้อบัตรคอนเสิร์ตจาก All Ticket โดยใช้ Playwright

## ⚠️ ข้อควรระวัง

- **ไม่ข้ามคิว** - ต้องรอคิวตามปกติ
- **ไม่แก้ CAPTCHA** - ต้องแก้เอง
- **ไม่ข้าม 3DS** - ต้องยืนยันธนาคารเอง
- **UI อาจเปลี่ยน** - ต้องปรับ selector เป็นครั้งคราว

## 🚀 วิธีใช้งาน

### 1. ติดตั้ง (ทำครั้งเดียว)

```bash
# ติดตั้ง dependencies
npm install

# ติดตั้ง Playwright browser
npx playwright install chromium
```

### 2. วิธีใช้งาน

#### วิธีที่ 1: ใช้ Web UI (แนะนำ) 🎯

```bash
# เปิด Web Interface
npm run start:ui
```

จากนั้นเปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

**ข้อดี:**
- ตั้งค่าผ่าน UI ง่ายๆ
- ดู log แบบ real-time
- ควบคุมบอทผ่านปุ่ม
- บันทึกการตั้งค่าอัตโนมัติ

#### วิธีที่ 2: Command Line

1. คัดลอกไฟล์ `env.example` เป็น `.env`
2. เปิดไฟล์ `.env` และกรอกข้อมูล:

```env
ALLTICKET_EMAIL=your-email@example.com
ALLTICKET_PASSWORD=your-password
ALLTICKET_EVENT_URL=https://www.allticket.com/event/...
ALLTICKET_CARD_LAST4=1234
ALLTICKET_HOLDER_NAME=ชื่อบนบัตร
ALLTICKET_CVV=123
ALLTICKET_EXPMONTH=12
ALLTICKET_EXPYEAR=2025
```

3. รันสคริปต์:

```bash
# รันโดยตรง
npm run start

# หรือ build แล้วรัน
npm run build
npm run run:built
```

**หมายเหตุ:** 
- `ALLTICKET_EMAIL`, `ALLTICKET_PASSWORD`, `ALLTICKET_EVENT_URL` **จำเป็นต้องกรอก**
- ข้อมูลบัตรเป็นตัวเลือก (ไม่เก็บเลขบัตรเต็มเพื่อความปลอดภัย)

## 📋 สิ่งที่สคริปต์ทำ

1. **เปิดหน้าเว็บ** - ไปที่ URL อีเวนต์ที่กำหนด
2. **เข้าสู่ระบบ** - กรอก email/password ถ้าจำเป็น
3. **คลิกปุ่มซื้อ** - รอและคลิกปุ่มซื้อบัตร
4. **ช่วยเลือกโซน** - คลิกปุ่มถัดไป/ยืนยัน
5. **กรอกข้อมูลบัตร** - กรอกข้อมูลที่กำหนดไว้ (ถ้ามี)

## 🛠️ การแก้ไขปัญหา

### สคริปต์ไม่ทำงาน
- ตรวจสอบว่าไฟล์ `.env` มีข้อมูลครบ
- ตรวจสอบ URL อีเวนต์ถูกต้อง

### ปุ่มไม่เจอ
- UI ของ All Ticket อาจเปลี่ยน
- ต้องปรับ selector ในไฟล์ `src/allticket.ts`

### ต้องแก้ CAPTCHA
- สคริปต์จะหยุดรอให้คุณแก้ CAPTCHA เอง
- หลังจากแก้เสร็จ สคริปต์จะทำงานต่อ

## 📁 โครงสร้างไฟล์

```
ticket/
├── src/
│   ├── allticket.ts    # สคริปต์หลัก
│   └── config.ts       # การจัดการ config
├── dist/               # ไฟล์ที่ build แล้ว
├── .env               # ข้อมูลส่วนตัว (สร้างเอง)
├── env.example        # ตัวอย่าง config
├── package.json       # dependencies และ scripts
└── tsconfig.json      # TypeScript config
```

## 🔧 การปรับแต่ง

หาก All Ticket เปลี่ยน UI สามารถแก้ไข selector ใน `src/allticket.ts`:

```typescript
// ปุ่มซื้อบัตร
const buyButtonSelectors = [
  'button:has-text("ซื้อบัตร")',
  'button:has-text("Buy")',
  // เพิ่ม selector ใหม่ได้
];

// ปุ่มถัดไป
const nextSelectors = [
  'button:has-text("Next")',
  'button:has-text("ถัดไป")',
  // เพิ่ม selector ใหม่ได้
];
```

## ⚡ คำสั่งที่ใช้บ่อย

```bash
# เปิด Web UI (แนะนำ)
npm run start:ui

# รันสคริปต์ command line
npm run start

# Build TypeScript
npm run build

# รันไฟล์ที่ build แล้ว
npm run run:built
npm run run:ui

# ติดตั้ง Playwright ใหม่
npx playwright install chromium
```

## 📞 การช่วยเหลือ

หากมีปัญหา:
1. ตรวจสอบ console log
2. ดูว่า browser เปิดขึ้นมาหรือไม่
3. ตรวจสอบ selector ว่าถูกต้องหรือไม่
4. UI ของ All Ticket อาจเปลี่ยน ต้องปรับ selector

---
**หมายเหตุ:** สคริปต์นี้เป็นเครื่องมือช่วยเท่านั้น ไม่รับประกันว่าจะได้บัตร ต้องใช้ร่วมกับความเร็วในการตอบสนองของมนุษย์
