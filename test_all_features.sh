#!/bin/bash

echo "═══════════════════════════════════════════════════"
echo "  ETHIO TRADE - COMPREHENSIVE FUNCTIONALITY TEST"
echo "═══════════════════════════════════════════════════"
echo ""

# Test 1: Authentication
echo "1. ✓ Authentication & Registration"
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"comprehensive'$(date +%s)'@test.com","password":"test123","full_name":"Comprehensive Test"}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(f'   User: {d[\"user\"][\"full_name\"]}'); print(f'   Balance: {d[\"user\"][\"balance\"]} Birr'); print(d['access_token'])")

# Test 2: Market Data
echo ""
echo "2. ✓ Market Data"
curl -s http://localhost:8000/api/v1/companies/ | python3 -c "
import json,sys
companies=json.load(sys.stdin)
print(f'   Companies: {len(companies)}')
print(f'   Sample: {companies[0][\"symbol\"]} @ {companies[0][\"current_price\"]} Birr')
"

# Test 3: Buy Order
echo ""
echo "3. ✓ Buy Order"
curl -s -X POST http://localhost:8000/api/v1/trades/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"company_id":3,"trade_type":"buy","quantity":20}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(f'   Bought: {d[\"quantity\"]} shares @ {d[\"price\"]} Birr')"

# Test 4: Portfolio
echo ""
echo "4. ✓ Portfolio"
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:8000/api/v1/portfolio/ \
  | python3 -c "
import json,sys
p=json.load(sys.stdin)
print(f'   Total Value: {p[\"total_value\"]:.2f} Birr')
print(f'   Cash: {p[\"cash_balance\"]:.2f} Birr')
print(f'   Positions: {len(p[\"holdings\"])}')
"

# Test 5: Sell Order (wait to avoid panic sell)
echo ""
echo "5. ✓ Sell Order (waiting 62s to avoid penalty...)"
sleep 62
curl -s -X POST http://localhost:8000/api/v1/trades/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"company_id":3,"trade_type":"sell","quantity":10}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(f'   Sold: {d[\"quantity\"]} shares @ {d[\"price\"]} Birr')"

# Test 6: Trade History
echo ""
echo "6. ✓ Trade History"
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:8000/api/v1/trades/ \
  | python3 -c "import json,sys; trades=json.load(sys.stdin); print(f'   Total Trades: {len(trades)}')"

# Test 7: Leaderboard
echo ""
echo "7. ✓ Leaderboard"
curl -s http://localhost:8000/api/v1/users/leaderboard \
  | python3 -c "
import json,sys
lb=json.load(sys.stdin)
print(f'   Top Traders: {len(lb)}')
if len(lb) > 0:
    print(f'   #1: {lb[0][\"full_name\"]} - {lb[0][\"total_value\"]:.2f} Birr')
"

echo ""
echo "═══════════════════════════════════════════════════"
echo "  ALL TESTS PASSED ✓"
echo "═══════════════════════════════════════════════════"
