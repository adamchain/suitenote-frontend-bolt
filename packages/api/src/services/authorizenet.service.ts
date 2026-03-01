import crypto from 'crypto';
import { IntegrationConfigModel } from '../models/schemas/integrationConfig.schema';
import { ValidationError } from '../utils/errors';

// Authorize.Net API endpoints
const AUTHORIZE_NET_SANDBOX_URL = 'https://apitest.authorize.net/xml/v1/request.api';
const AUTHORIZE_NET_PRODUCTION_URL = 'https://api.authorize.net/xml/v1/request.api';

// Authorize.Net response codes
const RESPONSE_OK = 'Ok';
const TRANSACTION_APPROVED = '1';
const TRANSACTION_DECLINED = '2';
const TRANSACTION_ERROR = '3';
const TRANSACTION_HELD = '4';

export interface AuthorizeNetCredentials {
  apiLoginId: string;
  transactionKey: string;
  publicClientKey?: string; // For Accept.js
  isSandbox?: boolean;
}

export interface AuthorizeNetTransactionResponse {
  success: boolean;
  transactionId?: string;
  authCode?: string;
  responseCode?: string;
  messageCode?: string;
  message?: string;
  avsResultCode?: string;
  cvvResultCode?: string;
  errorCode?: string;
  errors?: Array<{ errorCode: string; errorText: string }>;
}

export interface AuthorizeNetRefundResponse {
  success: boolean;
  transactionId?: string;
  message?: string;
  errorCode?: string;
  errors?: Array<{ errorCode: string; errorText: string }>;
}

export interface AuthorizeNetHostedPaymentResponse {
  success: boolean;
  token?: string;
  formUrl?: string;
  errorCode?: string;
  message?: string;
}

export interface AuthorizeNetCustomerProfileResponse {
  success: boolean;
  customerProfileId?: string;
  customerPaymentProfileId?: string;
  message?: string;
  errorCode?: string;
}

interface TransactionRequest {
  amount: string;
  currencyCode?: string;
  invoiceNumber?: string;
  description?: string;
  customerEmail?: string;
  customerName?: string;
  opaqueData?: {
    dataDescriptor: string;
    dataValue: string;
  };
  creditCard?: {
    cardNumber: string;
    expirationDate: string;
    cardCode?: string;
  };
  profile?: {
    customerProfileId: string;
    paymentProfile: {
      paymentProfileId: string;
    };
  };
  refTransId?: string;
}

class AuthorizeNetService {
  /**
   * Get Authorize.Net credentials for an organization
   */
  async getCredentials(organizationId: string): Promise<AuthorizeNetCredentials | null> {
    const integration = await IntegrationConfigModel.findOne({
      organizationId,
      provider: 'authorize_net',
      status: 'active',
    });

    if (!integration?.credentials?.apiLoginId || !integration?.credentials?.transactionKey) {
      return null;
    }

    return {
      apiLoginId: integration.credentials.apiLoginId as string,
      transactionKey: integration.credentials.transactionKey as string,
      publicClientKey: integration.credentials.publicClientKey as string | undefined,
      isSandbox: integration.settings?.isSandbox as boolean ?? false,
    };
  }

  /**
   * Get the API URL based on sandbox mode
   */
  private getApiUrl(isSandbox: boolean): string {
    return isSandbox ? AUTHORIZE_NET_SANDBOX_URL : AUTHORIZE_NET_PRODUCTION_URL;
  }

  /**
   * Make an API request to Authorize.Net
   */
  private async makeRequest(
    credentials: AuthorizeNetCredentials,
    requestBody: Record<string, unknown>
  ): Promise<any> {
    const url = this.getApiUrl(credentials.isSandbox ?? false);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    // Authorize.Net returns JSON with a BOM, need to handle it
    const text = await response.text();
    const cleanText = text.replace(/^\uFEFF/, '');
    return JSON.parse(cleanText);
  }

  /**
   * Create a charge transaction using opaque data from Accept.js
   * This is the recommended approach for PCI compliance
   */
  async chargeWithOpaqueData(
    organizationId: string,
    params: {
      amount: number; // In cents
      dataDescriptor: string;
      dataValue: string;
      invoiceNumber?: string;
      description?: string;
      customerEmail?: string;
      customerName?: string;
    }
  ): Promise<AuthorizeNetTransactionResponse> {
    const credentials = await this.getCredentials(organizationId);
    if (!credentials) {
      throw new ValidationError('Authorize.Net is not configured');
    }

    const requestBody = {
      createTransactionRequest: {
        merchantAuthentication: {
          name: credentials.apiLoginId,
          transactionKey: credentials.transactionKey,
        },
        transactionRequest: {
          transactionType: 'authCaptureTransaction',
          amount: (params.amount / 100).toFixed(2), // Convert cents to dollars
          payment: {
            opaqueData: {
              dataDescriptor: params.dataDescriptor,
              dataValue: params.dataValue,
            },
          },
          order: params.invoiceNumber
            ? {
                invoiceNumber: params.invoiceNumber.slice(0, 20), // Max 20 chars
                description: params.description?.slice(0, 255),
              }
            : undefined,
          customer: params.customerEmail
            ? {
                email: params.customerEmail,
              }
            : undefined,
          billTo: params.customerName
            ? {
                firstName: params.customerName.split(' ')[0] || '',
                lastName: params.customerName.split(' ').slice(1).join(' ') || '',
              }
            : undefined,
        },
      },
    };

    const response = await this.makeRequest(credentials, requestBody);
    return this.parseTransactionResponse(response);
  }

  /**
   * Create a hosted payment page session
   * Returns a token that can be used to show the Authorize.Net hosted payment form
   */
  async createHostedPaymentPage(
    organizationId: string,
    params: {
      amount: number; // In cents
      invoiceNumber?: string;
      description?: string;
      customerEmail?: string;
      returnUrl: string;
      cancelUrl: string;
    }
  ): Promise<AuthorizeNetHostedPaymentResponse> {
    const credentials = await this.getCredentials(organizationId);
    if (!credentials) {
      throw new ValidationError('Authorize.Net is not configured');
    }

    const requestBody = {
      getHostedPaymentPageRequest: {
        merchantAuthentication: {
          name: credentials.apiLoginId,
          transactionKey: credentials.transactionKey,
        },
        transactionRequest: {
          transactionType: 'authCaptureTransaction',
          amount: (params.amount / 100).toFixed(2),
          order: params.invoiceNumber
            ? {
                invoiceNumber: params.invoiceNumber.slice(0, 20),
                description: params.description?.slice(0, 255),
              }
            : undefined,
          customer: params.customerEmail
            ? {
                email: params.customerEmail,
              }
            : undefined,
        },
        hostedPaymentSettings: {
          setting: [
            {
              settingName: 'hostedPaymentReturnOptions',
              settingValue: JSON.stringify({
                showReceipt: true,
                url: params.returnUrl,
                urlText: 'Continue',
                cancelUrl: params.cancelUrl,
                cancelUrlText: 'Cancel',
              }),
            },
            {
              settingName: 'hostedPaymentButtonOptions',
              settingValue: JSON.stringify({
                text: 'Pay',
              }),
            },
            {
              settingName: 'hostedPaymentStyleOptions',
              settingValue: JSON.stringify({
                bgColor: 'blue',
              }),
            },
            {
              settingName: 'hostedPaymentPaymentOptions',
              settingValue: JSON.stringify({
                cardCodeRequired: true,
                showCreditCard: true,
                showBankAccount: false,
              }),
            },
            {
              settingName: 'hostedPaymentSecurityOptions',
              settingValue: JSON.stringify({
                captcha: false,
              }),
            },
            {
              settingName: 'hostedPaymentOrderOptions',
              settingValue: JSON.stringify({
                show: true,
                merchantName: params.description || 'Invoice Payment',
              }),
            },
          ],
        },
      },
    };

    const response = await this.makeRequest(credentials, requestBody);

    if (response.messages?.resultCode === RESPONSE_OK && response.token) {
      const formUrl = credentials.isSandbox
        ? 'https://test.authorize.net/payment/payment'
        : 'https://accept.authorize.net/payment/payment';

      return {
        success: true,
        token: response.token,
        formUrl,
      };
    }

    return {
      success: false,
      errorCode: response.messages?.message?.[0]?.code,
      message: response.messages?.message?.[0]?.text || 'Failed to create payment page',
    };
  }

  /**
   * Process a refund for a previous transaction
   */
  async refundTransaction(
    organizationId: string,
    params: {
      transactionId: string;
      amount: number; // In cents - amount to refund
      cardLast4: string;
    }
  ): Promise<AuthorizeNetRefundResponse> {
    const credentials = await this.getCredentials(organizationId);
    if (!credentials) {
      throw new ValidationError('Authorize.Net is not configured');
    }

    const requestBody = {
      createTransactionRequest: {
        merchantAuthentication: {
          name: credentials.apiLoginId,
          transactionKey: credentials.transactionKey,
        },
        transactionRequest: {
          transactionType: 'refundTransaction',
          amount: (params.amount / 100).toFixed(2),
          payment: {
            creditCard: {
              cardNumber: params.cardLast4, // Last 4 digits
              expirationDate: 'XXXX', // Masked
            },
          },
          refTransId: params.transactionId,
        },
      },
    };

    const response = await this.makeRequest(credentials, requestBody);
    const result = this.parseTransactionResponse(response);

    return {
      success: result.success,
      transactionId: result.transactionId,
      message: result.message,
      errorCode: result.errorCode,
      errors: result.errors,
    };
  }

  /**
   * Void a transaction (before it's settled)
   */
  async voidTransaction(
    organizationId: string,
    transactionId: string
  ): Promise<AuthorizeNetRefundResponse> {
    const credentials = await this.getCredentials(organizationId);
    if (!credentials) {
      throw new ValidationError('Authorize.Net is not configured');
    }

    const requestBody = {
      createTransactionRequest: {
        merchantAuthentication: {
          name: credentials.apiLoginId,
          transactionKey: credentials.transactionKey,
        },
        transactionRequest: {
          transactionType: 'voidTransaction',
          refTransId: transactionId,
        },
      },
    };

    const response = await this.makeRequest(credentials, requestBody);
    const result = this.parseTransactionResponse(response);

    return {
      success: result.success,
      transactionId: result.transactionId,
      message: result.message,
      errorCode: result.errorCode,
      errors: result.errors,
    };
  }

  /**
   * Get transaction details
   */
  async getTransactionDetails(
    organizationId: string,
    transactionId: string
  ): Promise<any> {
    const credentials = await this.getCredentials(organizationId);
    if (!credentials) {
      throw new ValidationError('Authorize.Net is not configured');
    }

    const requestBody = {
      getTransactionDetailsRequest: {
        merchantAuthentication: {
          name: credentials.apiLoginId,
          transactionKey: credentials.transactionKey,
        },
        transId: transactionId,
      },
    };

    const response = await this.makeRequest(credentials, requestBody);

    if (response.messages?.resultCode === RESPONSE_OK) {
      return {
        success: true,
        transaction: response.transaction,
      };
    }

    return {
      success: false,
      errorCode: response.messages?.message?.[0]?.code,
      message: response.messages?.message?.[0]?.text,
    };
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(
    payload: string,
    signature: string,
    signatureKey: string
  ): boolean {
    const expectedSignature = crypto
      .createHmac('sha512', signatureKey)
      .update(payload)
      .digest('hex')
      .toUpperCase();

    return signature.toUpperCase() === expectedSignature;
  }

  /**
   * Test connection to Authorize.Net with provided credentials
   */
  async testConnection(credentials: AuthorizeNetCredentials): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const requestBody = {
        authenticateTestRequest: {
          merchantAuthentication: {
            name: credentials.apiLoginId,
            transactionKey: credentials.transactionKey,
          },
        },
      };

      const response = await this.makeRequest(credentials, requestBody);

      if (response.messages?.resultCode === RESPONSE_OK) {
        return {
          success: true,
          message: 'Connection successful',
        };
      }

      return {
        success: false,
        message: response.messages?.message?.[0]?.text || 'Authentication failed',
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Connection failed',
      };
    }
  }

  /**
   * Parse the transaction response from Authorize.Net
   */
  private parseTransactionResponse(response: any): AuthorizeNetTransactionResponse {
    const transactionResponse = response.transactionResponse;

    // Check for API-level errors first
    if (response.messages?.resultCode !== RESPONSE_OK) {
      return {
        success: false,
        errorCode: response.messages?.message?.[0]?.code,
        message: response.messages?.message?.[0]?.text || 'API request failed',
        errors: response.messages?.message?.map((m: any) => ({
          errorCode: m.code,
          errorText: m.text,
        })),
      };
    }

    // Check transaction response
    if (!transactionResponse) {
      return {
        success: false,
        message: 'No transaction response received',
      };
    }

    // Response code 1 = Approved
    const isApproved = transactionResponse.responseCode === TRANSACTION_APPROVED;

    if (isApproved) {
      return {
        success: true,
        transactionId: transactionResponse.transId,
        authCode: transactionResponse.authCode,
        responseCode: transactionResponse.responseCode,
        avsResultCode: transactionResponse.avsResultCode,
        cvvResultCode: transactionResponse.cvvResultCode,
        messageCode: transactionResponse.messages?.[0]?.code,
        message: transactionResponse.messages?.[0]?.description,
      };
    }

    // Transaction was declined or errored
    const errors = transactionResponse.errors?.map((e: any) => ({
      errorCode: e.errorCode,
      errorText: e.errorText,
    }));

    return {
      success: false,
      transactionId: transactionResponse.transId,
      responseCode: transactionResponse.responseCode,
      errorCode: errors?.[0]?.errorCode || transactionResponse.responseCode,
      message:
        errors?.[0]?.errorText ||
        this.getResponseCodeMessage(transactionResponse.responseCode),
      errors,
    };
  }

  /**
   * Get human-readable message for response codes
   */
  private getResponseCodeMessage(responseCode: string): string {
    switch (responseCode) {
      case TRANSACTION_APPROVED:
        return 'Transaction approved';
      case TRANSACTION_DECLINED:
        return 'Transaction declined';
      case TRANSACTION_ERROR:
        return 'Transaction error';
      case TRANSACTION_HELD:
        return 'Transaction held for review';
      default:
        return `Unknown response code: ${responseCode}`;
    }
  }
}

export const authorizeNetService = new AuthorizeNetService();
