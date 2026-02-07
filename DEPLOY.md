# 投資績效追蹤 - 完整部署指南

本文件說明如何將投資績效追蹤應用程式部署到 Vercel（前端）和 Railway（後端 + PostgreSQL）。

## 架構概覽

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Vercel        │         │    Railway       │         │     Neon        │
│   Frontend      │────────▶│   Backend API    │────────▶│   PostgreSQL    │
│   (Vite + React)│         │   (Express)     │         │   (Database)    │
└─────────────────┘         └──────────────────┘         └─────────────────┘
```

## 部署狀態

### ✅ 前端已部署
- **Production URL**: https://investment-tracker-6vfbx8efp-rawrnd1980-2886s-projects.vercel.app
- **專案名稱**: investment-tracker

### 🔄 後端待部署
- **Railway**: 待設定
- **Neon PostgreSQL**: 待設定

## 完整部署步驟

### 第一步：設定 Neon PostgreSQL 資料庫

#### 1.1 建立 Neon 帳號
1. 前往 https://neon.tech
2. 使用 GitHub 帳號登入

#### 1.2 建立新專案
1. 點擊 "New Project"
2. 輸入名稱：`investment-tracker`
3. 選擇區域（如 `US East`）
4. 點擊 "Create Project"

#### 1.3 取得連線字串
1. 前往 "Connection Details"
2. 複製連線字串，格式如下：
   ```
   postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require
   ```
3. **儲存此字串** - 之後會用到

#### 1.4 初始化資料庫結構
在 Neon Console 中執行 `scripts/setup-postgres.sql` 的內容

---

### 第二步：部署後端到 Railway

#### 2.1 建立 Railway 帳號
1. 前往 https://railway.app
2. 使用 GitHub 帳號登入

#### 2.2 建立新專案
1. 點擊 "New Project"
2. 選擇 "Deploy from GitHub repo"
3. 選擇投資追蹤專案的儲存庫
4. 點擊 "Deploy Now"

#### 2.3 設定環境變數
在 Railway 專案的 "Variables" 標籤頁中新增：

```env
DATABASE_URL=postgres://user:password@ep-xxx.us-east-1.aws.neon.tech/investment_tracker?sslmode=require
NODE_ENV=production
PORT=3001
```

#### 2.4 部署驗證
- 訪問：`https://your-app.up.railway.app/health`
- 應該看到：`{"status":"ok","timestamp":"..."}`

---

### 第三步：更新前端設定

#### 3.1 設定 Vercel 環境變數
1. 前往 Vercel Dashboard
2. 選擇前端專案
3. 前往 "Settings" → "Environment Variables"
4. 新增：
   ```
   VITE_API_URL=https://your-railway-app.up.railway.app
   ```

#### 3.2 或建立本機 .env.production
```bash
cd investment-tracker
echo "VITE_API_URL=https://your-railway-app.up.railway.app" > .env.production
```

---

### 第四步：測試完整流程

#### 4.1 測試後端 API
```bash
# 測試帳號端點
curl https://your-app.up.railway.app/api/accounts

# 健康檢查
curl https://your-app.up.railway.app/health
```

#### 4.2 測試前端
1. 訪問 Vercel 前端 URL
2. 建立新帳號
3. 新增貨幣帳戶
4. 建立交易
5. 驗證資料顯示正確

#### 4.3 驗證資料庫
在 Neon Query 編輯器中執行：
```sql
SELECT * FROM accounts;
SELECT * FROM transactions;
```

---

## 快速部署命令

```bash
cd investment-tracker

# 安裝依賴
npm install

# 新增 PostgreSQL 支援
npm install pg

# 建構專案
npm run build

# 部署到 Vercel
npx vercel --prod

# 或使用 Railway CLI
npm install -g @railway/cli
railway login
railway link
railway up
```

---

## 環境變數

### 本機開發 (.env.local)
```env
# API 基礎 URL（開發）
VITE_API_URL=http://localhost:3001

# 資料庫 URL（本機 PostgreSQL）
DATABASE_URL=postgres://localhost:5432/investment_tracker
```

### 生產環境
```env
# Vercel 前端
VITE_API_URL=https://your-railway-app.up.railway.app

# Railway 後端
DATABASE_URL=postgres://user:password@ep-xxx.neon.tech/investment_tracker?sslmode=require
```

---

## 免費額度摘要

| 服務 | 免費額度 | 說明 |
|------|----------|------|
| Vercel 前端 | Hobby tier | 無限網站、頻寬 |
| Railway 後端 | $5 信用額/月 | 小型專案足夠 |
| Neon 資料庫 | 10 GB 儲存 | 100 個專案 |
| **總計** | **免費** | 小型專案 |

---

## 故障排除

### 後端啟動失敗
1. 檢查 Railway "Logs"
2. 常見問題：
   - 缺少 `DATABASE_URL` 變數
   - 連線字串格式錯誤
   - 連接埠衝突

### 資料庫連線錯誤
1. 驗證 Neon 連線字串正確
2. 檢查 Neon IP 允許名單
3. 確認 `sslmode=require` 在連線字串中

### 前端無法連線後端
1. 驗證 `VITE_API_URL` 設定正確
2. 檢查瀏覽器主控台 CORS 錯誤
3. 確認 Railway 後端已啟用 CORS

### 資料未持久化
1. Neon 在 7 天無活動後會暫停
2. 暫停後的第一個請求可能較慢
3. 檢查 Neon Dashboard 連線問題

---

## PWA 支援

### 安裝為應用程式

#### 桌面端 (Chrome/Edge)
- 右上角「安裝」按鈕
- 或網址列右側「安裝」圖示

#### 行動裝置 (iOS/Android)
- iOS：分享按鈕 → 「加入主畫面」
- Android：Chrome 選單 → 「安裝應用程式」

### 離線功能
- 股價資料：Network-first 策略（5分鐘快取）
- 應用程式資源：Cache-first 策略
- 快取自動更新

---

## 備份策略

### Neon 自動備份
- Neon 自動建立分支保護
- 可手動建立分支作為備份

### 手動匯出
在應用程式中使用「匯出資料」功能備份投資組合。

---

## 技術支援

- Railway 文檔：https://docs.railway.app
- Neon 文檔：https://neon.tech/docs
- Vercel 文檔：https://vercel.com/docs
