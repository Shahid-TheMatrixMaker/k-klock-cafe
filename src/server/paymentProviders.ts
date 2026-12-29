export interface GatewayCreateSessionRequest {
  orderId: string;
  orderCode: string;
  amountBDT: number;
  callbackUrl: string;
}

export interface GatewayCreateSessionResult {
  enabled: false;
  provider: 'bkash' | 'nagad';
  error: string;
}

export interface GatewayVerifyResult {
  verified: false;
  error: string;
}

export interface PaymentGatewayAdapter {
  readonly provider: 'bkash' | 'nagad';
  isEnabled(): false;
  createPaymentSession(req: GatewayCreateSessionRequest): Promise<GatewayCreateSessionResult>;
  verifyServerCallback(gatewayPaymentId: string): Promise<GatewayVerifyResult>;
}

const DEMO_DISABLED_MSG =
  'Live payment gateways are permanently disabled in this free demo portfolio showcase. No merchant credentials, API keys, or billing are used.';

/**
 * Disabled placeholder adapter for bKash (demo showcase only).
 * Does not read any environment variables or make external payment requests.
 */
class DisabledBkashDemoAdapter implements PaymentGatewayAdapter {
  readonly provider = 'bkash' as const;

  isEnabled(): false {
    return false;
  }

  async createPaymentSession(_req: GatewayCreateSessionRequest): Promise<GatewayCreateSessionResult> {
    return {
      enabled: false,
      provider: 'bkash',
      error: DEMO_DISABLED_MSG,
    };
  }

  async verifyServerCallback(_gatewayPaymentId: string): Promise<GatewayVerifyResult> {
    return {
      verified: false,
      error: DEMO_DISABLED_MSG,
    };
  }
}

/**
 * Disabled placeholder adapter for Nagad (demo showcase only).
 * Does not read any environment variables or make external payment requests.
 */
class DisabledNagadDemoAdapter implements PaymentGatewayAdapter {
  readonly provider = 'nagad' as const;

  isEnabled(): false {
    return false;
  }

  async createPaymentSession(_req: GatewayCreateSessionRequest): Promise<GatewayCreateSessionResult> {
    return {
      enabled: false,
      provider: 'nagad',
      error: DEMO_DISABLED_MSG,
    };
  }

  async verifyServerCallback(_gatewayPaymentId: string): Promise<GatewayVerifyResult> {
    return {
      verified: false,
      error: DEMO_DISABLED_MSG,
    };
  }
}

export const bkashGateway = new DisabledBkashDemoAdapter();
export const nagadGateway = new DisabledNagadDemoAdapter();

export function getPaymentGatewayCapabilities() {
  return {
    mode: 'demo' as const,
    v2Enabled: false,
    bkashReady: false,
    nagadReady: false,
    message: 'Demo / test mode only — no live payment gateway, secrets, or billing required.',
  };
}
