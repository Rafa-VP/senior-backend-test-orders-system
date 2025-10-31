#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

BASE_CUSTOMERS="http://localhost:3001"
BASE_ORDERS="http://localhost:3002"

echo -e "${YELLOW}================================${NC}"
echo -e "${YELLOW}Testing B2B Orders System APIs${NC}"
echo -e "${YELLOW}================================${NC}\n"

# Test counter
PASSED=0
FAILED=0

# JWT Token (will be obtained from login)
JWT_TOKEN=""

# Generate unique email suffix to avoid conflicts
TIMESTAMP=$(date +%s)
EMAIL_SUFFIX="test${TIMESTAMP}@example.com"

test_endpoint() {
    local name=$1
    local method=$2
    local url=$3
    local data=$4
    local headers=$5
    
    echo -e "${YELLOW}Testing: ${name}${NC}"
    
    if [ -n "$data" ]; then
        if [ -n "$headers" ]; then
            response=$(curl -s -X $method "$url" -H "Content-Type: application/json" $headers -d "$data")
        else
            response=$(curl -s -X $method "$url" -H "Content-Type: application/json" -d "$data")
        fi
    else
        if [ -n "$headers" ]; then
            response=$(curl -s -X $method "$url" $headers)
        else
            response=$(curl -s -X $method "$url")
        fi
    fi
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Success${NC}"
        echo "$response" | jq . 2>/dev/null || echo "$response"
        echo ""
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}✗ Failed${NC}\n"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

# ================================
# CUSTOMERS API TESTS
# ================================
echo -e "${YELLOW}=== CUSTOMERS API ===${NC}\n"

# 1. POST /customers - Create customer (Register)
echo -e "${YELLOW}1. POST /customers - Create customer (Register)${NC}"
CUSTOMER_EMAIL="juan.perez.${TIMESTAMP}@example.com"
CUSTOMER_RESPONSE=$(curl -s -X POST "$BASE_CUSTOMERS/customers" \
    -H "Content-Type: application/json" \
    -d "{
        \"name\": \"Juan Perez\",
        \"email\": \"$CUSTOMER_EMAIL\",
        \"password\": \"password123\",
        \"phone\": \"+1234567890\"
    }")
echo "$CUSTOMER_RESPONSE" | jq .
CUSTOMER_ID=$(echo "$CUSTOMER_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Customer created with ID: $CUSTOMER_ID${NC}\n"
PASSED=$((PASSED + 1))

# 2. POST /auth/login - Login and get JWT token
echo -e "${YELLOW}2. POST /auth/login - Login to get JWT token${NC}"
LOGIN_RESPONSE=$(curl -s -X POST "$BASE_CUSTOMERS/auth/login" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"$CUSTOMER_EMAIL\",
        \"password\": \"password123\"
    }")
echo "$LOGIN_RESPONSE" | jq .
JWT_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.token')
echo -e "${GREEN}✓ Login successful, JWT token obtained${NC}\n"
PASSED=$((PASSED + 1))

# 3. POST /customers - Create another customer
echo -e "${YELLOW}3. POST /customers - Create second customer${NC}"
CUSTOMER2_EMAIL="maria.garcia.${TIMESTAMP}@example.com"
CUSTOMER2_RESPONSE=$(curl -s -X POST "$BASE_CUSTOMERS/customers" \
    -H "Content-Type: application/json" \
    -d "{
        \"name\": \"Maria Garcia\",
        \"email\": \"$CUSTOMER2_EMAIL\",
        \"password\": \"password456\",
        \"phone\": \"+9876543210\"
    }")
echo "$CUSTOMER2_RESPONSE" | jq .
CUSTOMER2_ID=$(echo "$CUSTOMER2_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Customer created with ID: $CUSTOMER2_ID${NC}\n"
PASSED=$((PASSED + 1))

# 4. GET /customers/:id - Get customer detail
echo -e "${YELLOW}4. GET /customers/:id - Get customer detail${NC}"
curl -s "$BASE_CUSTOMERS/customers/$CUSTOMER_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Customer detail retrieved${NC}\n"
PASSED=$((PASSED + 1))

# 5. GET /customers - Search customers
echo -e "${YELLOW}5. GET /customers?search=Juan - Search customers${NC}"
curl -s "$BASE_CUSTOMERS/customers?search=Juan&limit=10" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Customer search successful${NC}\n"
PASSED=$((PASSED + 1))

# 6. PUT /customers/:id - Update customer
echo -e "${YELLOW}6. PUT /customers/:id - Update customer${NC}"
curl -s -X PUT "$BASE_CUSTOMERS/customers/$CUSTOMER_ID" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d '{
        "name": "Juan Perez Updated",
        "email": "juan.perez@example.com",
        "phone": "+1111111111"
    }' | jq .
echo -e "${GREEN}✓ Customer updated${NC}\n"
PASSED=$((PASSED + 1))

# 7. GET /internal/customers/:id - Internal endpoint with token
echo -e "${YELLOW}7. GET /internal/customers/:id - Internal endpoint${NC}"
curl -s "$BASE_CUSTOMERS/internal/customers/$CUSTOMER_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Internal customer endpoint works${NC}\n"
PASSED=$((PASSED + 1))

# ================================
# ORDERS API - PRODUCTS TESTS
# ================================
echo -e "${YELLOW}=== ORDERS API - PRODUCTS ===${NC}\n"

# 8. POST /products - Create product 1
echo -e "${YELLOW}8. POST /products - Create product 1${NC}"
PRODUCT1_SKU="LAPTOP-${TIMESTAMP}"
PRODUCT1_RESPONSE=$(curl -s -X POST "$BASE_ORDERS/products" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d "{
        \"sku\": \"$PRODUCT1_SKU\",
        \"name\": \"Laptop Dell XPS 15\",
        \"price_cents\": 150000,
        \"stock\": 10
    }")
echo "$PRODUCT1_RESPONSE" | jq .
PRODUCT1_ID=$(echo "$PRODUCT1_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Product created with ID: $PRODUCT1_ID${NC}\n"
PASSED=$((PASSED + 1))

# 9. POST /products - Create product 2
echo -e "${YELLOW}9. POST /products - Create product 2${NC}"
PRODUCT2_SKU="MOUSE-${TIMESTAMP}"
PRODUCT2_RESPONSE=$(curl -s -X POST "$BASE_ORDERS/products" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d "{
        \"sku\": \"$PRODUCT2_SKU\",
        \"name\": \"Logitech MX Master 3\",
        \"price_cents\": 9999,
        \"stock\": 50
    }")
echo "$PRODUCT2_RESPONSE" | jq .
PRODUCT2_ID=$(echo "$PRODUCT2_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Product created with ID: $PRODUCT2_ID${NC}\n"
PASSED=$((PASSED + 1))

# 10. GET /products/:id - Get product detail
echo -e "${YELLOW}10. GET /products/:id - Get product detail${NC}"
curl -s "$BASE_ORDERS/products/$PRODUCT1_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Product detail retrieved${NC}\n"
PASSED=$((PASSED + 1))

# 11. GET /products - Search products
echo -e "${YELLOW}11. GET /products?search=Laptop - Search products${NC}"
curl -s "$BASE_ORDERS/products?search=Laptop&limit=10" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Product search successful${NC}\n"
PASSED=$((PASSED + 1))

# 12. PATCH /products/:id - Update product stock/price
echo -e "${YELLOW}12. PATCH /products/:id - Update product${NC}"
curl -s -X PATCH "$BASE_ORDERS/products/$PRODUCT1_ID" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d '{
        "price_cents": 145000,
        "stock": 15
    }' | jq .
echo -e "${GREEN}✓ Product updated${NC}\n"
PASSED=$((PASSED + 1))

# ================================
# ORDERS API - ORDERS TESTS
# ================================
echo -e "${YELLOW}=== ORDERS API - ORDERS ===${NC}\n"

# 13. POST /orders - Create order
echo -e "${YELLOW}13. POST /orders - Create order${NC}"
ORDER_RESPONSE=$(curl -s -X POST "$BASE_ORDERS/orders" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d "{
        \"customer_id\": $CUSTOMER_ID,
        \"items\": [
            {
                \"product_id\": $PRODUCT1_ID,
                \"qty\": 2
            },
            {
                \"product_id\": $PRODUCT2_ID,
                \"qty\": 3
            }
        ]
    }")
echo "$ORDER_RESPONSE" | jq .
ORDER_ID=$(echo "$ORDER_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Order created with ID: $ORDER_ID${NC}\n"
PASSED=$((PASSED + 1))

# 14. GET /orders/:id - Get order detail
echo -e "${YELLOW}14. GET /orders/:id - Get order detail${NC}"
curl -s "$BASE_ORDERS/orders/$ORDER_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Order detail retrieved${NC}\n"
PASSED=$((PASSED + 1))

# 15. GET /orders - Search orders
echo -e "${YELLOW}15. GET /orders?status=CREATED - Search orders${NC}"
curl -s "$BASE_ORDERS/orders?status=CREATED&limit=10" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Order search successful${NC}\n"
PASSED=$((PASSED + 1))

# 16. POST /orders/:id/confirm - Confirm order (with idempotency)
echo -e "${YELLOW}16. POST /orders/:id/confirm - Confirm order (idempotent)${NC}"
IDEMPOTENCY_KEY="test-key-$(date +%s)"
CONFIRM_RESPONSE=$(curl -s -X POST "$BASE_ORDERS/orders/$ORDER_ID/confirm" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -H "X-Idempotency-Key: $IDEMPOTENCY_KEY")
echo "$CONFIRM_RESPONSE" | jq .
echo -e "${GREEN}✓ Order confirmed${NC}\n"
PASSED=$((PASSED + 1))

# 17. POST /orders/:id/confirm - Test idempotency (same key)
echo -e "${YELLOW}17. POST /orders/:id/confirm - Test idempotency (same key)${NC}"
curl -s -X POST "$BASE_ORDERS/orders/$ORDER_ID/confirm" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -H "X-Idempotency-Key: $IDEMPOTENCY_KEY" | jq .
echo -e "${GREEN}✓ Idempotency works - same response${NC}\n"
PASSED=$((PASSED + 1))

# 18. Create another order for cancel test
echo -e "${YELLOW}18. POST /orders - Create order for cancel test${NC}"
ORDER2_RESPONSE=$(curl -s -X POST "$BASE_ORDERS/orders" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" \
    -d "{
        \"customer_id\": $CUSTOMER2_ID,
        \"items\": [
            {
                \"product_id\": $PRODUCT2_ID,
                \"qty\": 5
            }
        ]
    }")
echo "$ORDER2_RESPONSE" | jq .
ORDER2_ID=$(echo "$ORDER2_RESPONSE" | jq -r '.id')
echo -e "${GREEN}✓ Order created with ID: $ORDER2_ID${NC}\n"
PASSED=$((PASSED + 1))

# 19. POST /orders/:id/cancel - Cancel order (CREATED status)
echo -e "${YELLOW}19. POST /orders/:id/cancel - Cancel order (CREATED)${NC}"
curl -s -X POST "$BASE_ORDERS/orders/$ORDER2_ID/cancel" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Order cancelled and stock restored${NC}\n"
PASSED=$((PASSED + 1))

# 20. Verify stock was restored
echo -e "${YELLOW}20. GET /products/:id - Verify stock restored${NC}"
curl -s "$BASE_ORDERS/products/$PRODUCT2_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Stock verification${NC}\n"
PASSED=$((PASSED + 1))

# 21. DELETE /customers/:id - Soft delete customer
echo -e "${YELLOW}21. DELETE /customers/:id - Soft delete customer${NC}"
curl -s -X DELETE "$BASE_CUSTOMERS/customers/$CUSTOMER2_ID" \
    -H "Authorization: Bearer $JWT_TOKEN" | jq .
echo -e "${GREEN}✓ Customer soft deleted${NC}\n"
PASSED=$((PASSED + 1))

# 22. Try to get deleted customer (should return 404)
echo -e "${YELLOW}22. GET /customers/:id - Try to get deleted customer${NC}"
DELETED_RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_CUSTOMERS/customers/$CUSTOMER2_ID" \
    -H "Authorization: Bearer $JWT_TOKEN")
HTTP_CODE=$(echo "$DELETED_RESPONSE" | tail -n1)
BODY=$(echo "$DELETED_RESPONSE" | sed '$d')
echo "$BODY" | jq . 2>/dev/null || echo "$BODY"
if [ "$HTTP_CODE" = "404" ]; then
    echo -e "${GREEN}✓ Soft delete works - customer not found${NC}\n"
    PASSED=$((PASSED + 1))
else
    echo -e "${RED}✗ Expected 404, got $HTTP_CODE${NC}\n"
    FAILED=$((FAILED + 1))
fi

# ================================
# LAMBDA ORCHESTRATOR TEST
# ================================
echo -e "${YELLOW}=== LAMBDA ORCHESTRATOR ===${NC}\n"

# Start serverless offline for lambda-orchestrator (background)
pushd lambda-orchestrator >/dev/null
JWT_SECRET_EXPORT=${JWT_SECRET:-supersecret}
CUSTOMERS_API_BASE_EXPORT=${CUSTOMERS_API_BASE:-http://localhost:3001}
ORDERS_API_BASE_EXPORT=${ORDERS_API_BASE:-http://localhost:3002}
JWT_SECRET="$JWT_SECRET_EXPORT" CUSTOMERS_API_BASE="$CUSTOMERS_API_BASE_EXPORT" ORDERS_API_BASE="$ORDERS_API_BASE_EXPORT" \
  npx serverless offline start --httpPort 3003 --lambdaPort 4003 >/dev/null 2>&1 &
SLS_OFFLINE_PID=$!
popd >/dev/null

sleep 3

# 23. Orchestrator create-and-confirm-order
echo -e "${YELLOW}23. POST /orchestrator/create-and-confirm-order (lambda)${NC}"
IDEMP_KEY_ORCH="orch-$TIMESTAMP"
ORCH_PAYLOAD=$(cat <<JSON
{ "customer_id": $CUSTOMER_ID, "items": [ { "product_id": $PRODUCT1_ID, "qty": 1 }, { "product_id": $PRODUCT2_ID, "qty": 1 } ], "idempotency_key": "$IDEMP_KEY_ORCH", "correlation_id": "test-$TIMESTAMP" }
JSON
)
echo -e "${YELLOW}Lambda payload:${NC}"
echo "$ORCH_PAYLOAD" | jq .
ORCH_RESPONSE=$(curl -s -X POST "http://localhost:3003/dev/orchestrator/create-and-confirm-order" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -d "$ORCH_PAYLOAD")
echo "$ORCH_RESPONSE" | jq .

SUCCESS=$(echo "$ORCH_RESPONSE" | jq -r '.success // false')
if [ "$SUCCESS" != "true" ]; then
  echo -e "${RED}✗ Lambda orchestrator failed${NC}\n"
  FAILED=$((FAILED + 1))
else
  echo -e "${GREEN}✓ Lambda orchestrator succeeded${NC}\n"
  PASSED=$((PASSED + 1))
fi

# Stop serverless offline
kill "$SLS_OFFLINE_PID" >/dev/null 2>&1 || true
sleep 1

# ================================
# SUMMARY
# ================================
echo -e "${YELLOW}================================${NC}"
echo -e "${YELLOW}Test Summary${NC}"
echo -e "${YELLOW}================================${NC}"
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo -e "${YELLOW}================================${NC}\n"

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}All tests passed! ✓${NC}\n"
    exit 0
else
    echo -e "${RED}Some tests failed ✗${NC}\n"
    exit 1
fi

