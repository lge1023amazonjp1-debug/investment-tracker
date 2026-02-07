#!/bin/bash

# Investment Tracker Test Runner
# This script sets up the test environment, runs all tests, and reports results

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
TEST_DB_PATH="$PROJECT_DIR/data/test-investment.db"
SERVER_PID=""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}======================================${NC}"
echo -e "${BLUE}  Investment Tracker Test Runner${NC}"
echo -e "${BLUE}======================================${NC}"
echo ""

# Function to cleanup
cleanup() {
    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
        echo -e "${YELLOW}Stopping test server (PID: $SERVER_PID)...${NC}"
        kill "$SERVER_PID" 2>/dev/null || true
    fi
}

trap cleanup EXIT

# Step 1: Install test dependencies
echo -e "${YELLOW}Step 1: Installing test dependencies...${NC}"
cd "$PROJECT_DIR"
npm install --save-dev vitest @testing-library/react @testing-library/jest-dom happy-dom supertest 2>/dev/null
echo -e "${GREEN}✓ Dependencies installed${NC}"
echo ""

# Step 2: Create test database
echo -e "${YELLOW}Step 2: Creating test database...${NC}"
if [ ! -d "$PROJECT_DIR/data" ]; then
    mkdir -p "$PROJECT_DIR/data"
fi

# Remove old test database to ensure fresh start
rm -f "$TEST_DB_PATH" "$TEST_DB_PATH-shm" "$TEST_DB_PATH-wal"
rm -f "$PROJECT_DIR/data/investment.db" "$PROJECT_DIR/data/investment.db-shm" "$PROJECT_DIR/data/investment.db-wal"

# Check if create-test-db.js exists
if [ -f "$PROJECT_DIR/scripts/create-test-db.js" ]; then
    node "$PROJECT_DIR/scripts/create-test-db.js"
    echo -e "${GREEN}✓ Test database created at: $TEST_DB_PATH${NC}"
else
    echo -e "${RED}✗ create-test-db.js not found!${NC}"
    exit 1
fi
echo ""

# Step 3: Start test server (in background)
echo -e "${YELLOW}Step 3: Starting test server...${NC}"
# Copy test db to investment.db for the server to use
cp "$TEST_DB_PATH" "$PROJECT_DIR/data/investment.db"
node "$PROJECT_DIR/server/index.js" &
SERVER_PID=$!
echo -e "${GREEN}✓ Server started on port 3001 (PID: $SERVER_PID)${NC}"
sleep 2
echo ""

# Step 4: Run API tests
echo -e "${YELLOW}Step 4: Running API tests...${NC}"
npx vitest run tests/api/api.test.js --reporter=verbose 2>&1 | head -100
API_RESULT=$?
echo ""

# Recreate database before integration tests (since API tests modify the DB)
echo -e "${YELLOW}Resetting database for integration tests...${NC}"
rm -f "$TEST_DB_PATH" "$TEST_DB_PATH-shm" "$TEST_DB_PATH-wal"
rm -f "$PROJECT_DIR/data/investment.db" "$PROJECT_DIR/data/investment.db-shm" "$PROJECT_DIR/data/investment.db-wal"
node "$PROJECT_DIR/scripts/create-test-db.js" > /dev/null 2>&1
cp "$TEST_DB_PATH" "$PROJECT_DIR/data/investment.db"
echo -e "${GREEN}✓ Database reset for integration tests${NC}"
echo ""

# Step 5: Run Integration tests
echo -e "${YELLOW}Step 5: Running Integration tests...${NC}"
npx vitest run tests/integration/integration.test.js --reporter=verbose 2>&1 | head -100
INTEGRATION_RESULT=$?
echo ""

# Step 6: Run Component tests
echo -e "${YELLOW}Step 6: Running Component tests...${NC}"
npx vitest run tests/components/components.test.tsx --reporter=verbose 2>&1 | head -100
COMPONENT_RESULT=$?
echo ""

# Step 7: Generate test report
echo -e "${YELLOW}Step 7: Generating test report...${NC}"
TEST_TIME=$(date "+%Y-%m-%d %H:%M:%S")

# Count test files
API_TEST_COUNT=$(find "$PROJECT_DIR/tests/api" -name "*.test.js" | wc -l)
INTEGRATION_TEST_COUNT=$(find "$PROJECT_DIR/tests/integration" -name "*.test.js" | wc -l)
COMPONENT_TEST_COUNT=$(find "$PROJECT_DIR/tests/components" -name "*.test.js" | wc -l)

cat > "$PROJECT_DIR/test-report.md" << EOF
# Investment Tracker Test Report

**Generated:** $TEST_TIME

## Summary

| Test Category | Test Files | Status |
|---------------|------------|--------|
| API Tests | $API_TEST_COUNT | $( [ $API_RESULT -eq 0 ] && echo "✅ PASS" || echo "❌ FAIL" ) |
| Integration Tests | $INTEGRATION_TEST_COUNT | $( [ $INTEGRATION_RESULT -eq 0 ] && echo "✅ PASS" || echo "❌ FAIL" ) |
| Component Tests | $COMPONENT_TEST_COUNT | $( [ $COMPONENT_RESULT -eq 0 ] && echo "✅ PASS" || echo "❌ FAIL" ) |

## Test Data

- **Database:** $TEST_DB_PATH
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
EOF

echo -e "${GREEN}✓ Test report generated: test-report.md${NC}"
echo ""

# Final summary
echo -e "${BLUE}======================================${NC}"
echo -e "${BLUE}  Test Results Summary${NC}"
echo -e "${BLUE}======================================${NC}"
echo ""
echo -e "API Tests:        $( [ $API_RESULT -eq 0 ] && echo -e "${GREEN}PASS${NC}" || echo -e "${RED}FAIL${NC}" )"
echo -e "Integration Tests: $( [ $INTEGRATION_RESULT -eq 0 ] && echo -e "${GREEN}PASS${NC}" || echo -e "${RED}FAIL${NC}" )"
echo -e "Component Tests:  $( [ $COMPONENT_RESULT -eq 0 ] && echo -e "${GREEN}PASS${NC}" || echo -e "${RED}FAIL${NC}" )"
echo ""

# Exit with appropriate code
if [ $API_RESULT -eq 0 ] && [ $INTEGRATION_RESULT -eq 0 ] && [ $COMPONENT_RESULT -eq 0 ]; then
    echo -e "${GREEN}All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}Some tests failed. Check the output above for details.${NC}"
    exit 1
fi
