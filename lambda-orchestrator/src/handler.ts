import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import axios from 'axios';
import jwt from 'jsonwebtoken';

const CUSTOMERS_API_BASE = process.env.CUSTOMERS_API_BASE || 'http://localhost:3001';
const ORDERS_API_BASE = process.env.ORDERS_API_BASE || 'http://localhost:3002';
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjelou';

// Generate a service token for inter-service communication
const generateServiceToken = (): string => {
  return jwt.sign(
    {
      userId: 1,
      email: 'lambda-orchestrator@system.internal',
      role: 'service',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
};

interface OrderRequest {
  customer_id: number;
  items: Array<{
    product_id: number;
    qty: number;
  }>;
  idempotency_key: string;
  correlation_id?: string;
}

export const createAndConfirmOrder = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    console.log('[Lambda] Incoming request', {
      path: event.path,
      headers: Object.keys(event.headers || {}),
      rawBodyLen: (event.body || '').length,
    });
    const body: OrderRequest = JSON.parse(event.body || '{}');
    const incomingAuth = (event.headers?.Authorization || event.headers?.authorization || '') as string;
    const userJwt = incomingAuth.startsWith('Bearer ') ? incomingAuth.split(' ')[1] : undefined;

    // Validate required fields
    if (!body.customer_id || !body.items || !body.idempotency_key) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          success: false,
          error: 'Missing required fields: customer_id, items, idempotency_key',
        }),
      };
    }

    // Generate a fresh service token for this request
    const serviceToken = generateServiceToken();

    // Step 1: Validate customer
    let customer;
    try {
      const customerUrl = `${CUSTOMERS_API_BASE}/internal/customers/${body.customer_id}`;
      console.log('[Lambda] Validating customer', {
        url: customerUrl,
        hasServiceToken: !!serviceToken,
      });
      const customerResponse = await axios.get(customerUrl, {
        headers: { Authorization: `Bearer ${serviceToken}` },
      });
      console.log('[Lambda] Customer validation OK', {
        status: customerResponse.status,
      });
      customer = customerResponse.data;
    } catch (error: any) {
      console.error('[Lambda] Customer validation error', {
        status: error?.response?.status,
        data: error?.response?.data,
        message: error?.message,
      });
      return {
        statusCode: error.response?.status || 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          success: false,
          error: 'Customer validation failed',
          details: error.response?.data || error.message,
        }),
      };
    }

    // Step 2: Create order (requires user JWT on Orders API)
    let order;
    try {
      const createUrl = `${ORDERS_API_BASE}/orders`;
      console.log('[Lambda] Creating order', {
        url: createUrl,
        hasUserJwt: !!userJwt,
        itemsCount: body.items?.length || 0,
      });
      const orderResponse = await axios.post(
        createUrl,
        { customer_id: body.customer_id, items: body.items },
        { headers: { Authorization: `Bearer ${userJwt || ''}` } }
      );
      console.log('[Lambda] Order creation OK', { status: orderResponse.status });
      order = orderResponse.data;
    } catch (error: any) {
      console.error('[Lambda] Order creation error', {
        status: error?.response?.status,
        data: error?.response?.data,
        message: error?.message,
      });
      return {
        statusCode: error.response?.status || 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          success: false,
          error: 'Order creation failed',
          details: error.response?.data || error.message,
        }),
      };
    }

    // Step 3: Confirm order (requires user JWT and idempotency key)
    let confirmedOrder;
    try {
      const confirmUrl = `${ORDERS_API_BASE}/orders/${order.id}/confirm`;
      console.log('[Lambda] Confirming order', {
        url: confirmUrl,
        hasUserJwt: !!userJwt,
        idempotencyKey: body.idempotency_key,
      });
      const confirmResponse = await axios.post(
        confirmUrl,
        {},
        { headers: { Authorization: `Bearer ${userJwt || ''}`, 'X-Idempotency-Key': body.idempotency_key } }
      );
      console.log('[Lambda] Order confirmation OK', { status: confirmResponse.status });
      confirmedOrder = confirmResponse.data;
    } catch (error: any) {
      console.error('[Lambda] Order confirmation error', {
        status: error?.response?.status,
        data: error?.response?.data,
        message: error?.message,
      });
      return {
        statusCode: error.response?.status || 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          success: false,
          error: 'Order confirmation failed',
          details: error.response?.data || error.message,
        }),
      };
    }

    // Step 4: Return consolidated response
    return {
      statusCode: 201,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        success: true,
        correlationId: body.correlation_id || null,
        data: {
          customer: {
            id: customer.id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          },
          order: {
            id: confirmedOrder.id,
            status: confirmedOrder.status,
            total_cents: confirmedOrder.total_cents,
            items: confirmedOrder.items || [],
          },
        },
      }),
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        success: false,
        error: 'Internal server error',
        details: error.message,
      }),
    };
  }
};
