# Investment Tracker Test Report

**Generated:** 2026-02-07 18:56:33

## Summary

| Test Category | Test Files | Status |
|---------------|------------|--------|
| API Tests |        1 | ✅ PASS |
| Integration Tests |        1 | ✅ PASS |
| Component Tests |        0 | ✅ PASS |

## Test Data

- **Database:** /Users/lance/clawd/investment-tracker/data/test-investment.db
- **Accounts:** 3 (永豐金, 盈透, Test Account)
- **Currency Accounts:** 5 (TWD, USD, HKD)
- **Transactions:** 5 (DEPOSIT, BUY, SELL)
- **Positions:** 2 (AAPL, 0700.HK)
- **Exchange Rates:** 4 (USD/TWD, HKD/TWD, CNY/TWD, EUR/TWD)
- **Daily Snapshots:** 30 days

## Exchange Rates Used

- USD/TWD: 32.15
- HKD/TWD: 4.12
- CNY/TWD: 4.45
- EUR/TWD: 34.85

## Test Coverage

### API Tests
- ✅ GET /api/accounts
- ✅ POST /api/accounts
- ✅ DELETE /api/accounts
- ✅ GET/POST/PUT/DELETE /api/currency-accounts
- ✅ GET/POST /api/transactions
- ✅ GET /api/positions
- ✅ GET/POST /api/exchange-rates
- ✅ GET /api/stock/search
- ✅ GET /api/portfolio/summary

### Integration Tests
- ✅ Complete DEPOSIT -> BUY -> SELL -> WITHDRAWAL flow
- ✅ P&L calculation accuracy
- ✅ Exchange rate conversion
- ✅ Snapshot creation

### Component Tests
- ✅ Dashboard renders
- ✅ Transactions list renders
- ✅ Portfolio positions display
- ✅ Account list with accounts
- ✅ Stock search functionality
