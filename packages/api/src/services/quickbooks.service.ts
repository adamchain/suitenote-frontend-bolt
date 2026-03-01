import axios from 'axios';
import { config } from '../config';

// QuickBooks OAuth and API configuration
const QB_AUTH_URL = 'https://appcenter.intuit.com/connect/oauth2';
const QB_TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const QB_API_BASE = 'https://quickbooks.api.intuit.com/v3/company';
const QB_SANDBOX_API_BASE = 'https://sandbox-quickbooks.api.intuit.com/v3/company';

interface QuickBooksTokens {
  accessToken: string;
  refreshToken: string;
  realmId: string;
  expiresAt: Date;
}

interface QuickBooksConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  environment: 'sandbox' | 'production';
}

class QuickBooksService {
  private config: QuickBooksConfig;

  constructor() {
    this.config = {
      clientId: config.quickbooks?.clientId || process.env.QUICKBOOKS_CLIENT_ID || '',
      clientSecret: config.quickbooks?.clientSecret || process.env.QUICKBOOKS_CLIENT_SECRET || '',
      redirectUri: config.quickbooks?.redirectUri || process.env.QUICKBOOKS_REDIRECT_URI || '',
      environment: (config.quickbooks?.environment || process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox') as 'sandbox' | 'production',
    };
  }

  get isConfigured(): boolean {
    return !!(this.config.clientId && this.config.clientSecret && this.config.redirectUri);
  }

  private get apiBase(): string {
    return this.config.environment === 'production' ? QB_API_BASE : QB_SANDBOX_API_BASE;
  }

  // Generate OAuth authorization URL
  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      response_type: 'code',
      scope: 'com.intuit.quickbooks.accounting openid profile email',
      redirect_uri: this.config.redirectUri,
      state,
    });

    return `${QB_AUTH_URL}?${params.toString()}`;
  }

  // Exchange authorization code for tokens
  async exchangeCodeForTokens(code: string, realmId: string): Promise<QuickBooksTokens> {
    const auth = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');

    console.log('[QuickBooks] Exchanging code for tokens...');
    console.log('[QuickBooks] Redirect URI:', this.config.redirectUri);
    console.log('[QuickBooks] Code length:', code?.length);

    try {
      const response = await axios.post(
        QB_TOKEN_URL,
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.config.redirectUri,
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${auth}`,
            Accept: 'application/json',
          },
        }
      );

      const { access_token, refresh_token, expires_in, token_type } = response.data;
      console.log('[QuickBooks] Token exchange successful');
      console.log('[QuickBooks] Token type:', token_type);
      console.log('[QuickBooks] Expires in:', expires_in, 'seconds');
      console.log('[QuickBooks] Access token length:', access_token?.length);
      console.log('[QuickBooks] Refresh token length:', refresh_token?.length);

      return {
        accessToken: access_token,
        refreshToken: refresh_token,
        realmId,
        expiresAt: new Date(Date.now() + expires_in * 1000),
      };
    } catch (error: any) {
      console.error('[QuickBooks] Token exchange failed:', error.response?.data || error.message);
      console.error('[QuickBooks] Status:', error.response?.status);
      throw error;
    }
  }

  // Refresh access token
  async refreshTokens(refreshToken: string, realmId: string): Promise<QuickBooksTokens> {
    const auth = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');

    console.log('[QuickBooks] Refreshing access token...');

    try {
      const response = await axios.post(
        QB_TOKEN_URL,
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${auth}`,
            Accept: 'application/json',
          },
        }
      );

      const { access_token, refresh_token, expires_in } = response.data;

      console.log('[QuickBooks] Token refresh successful');

      return {
        accessToken: access_token,
        refreshToken: refresh_token,
        realmId,
        expiresAt: new Date(Date.now() + expires_in * 1000),
      };
    } catch (error: any) {
      console.error('[QuickBooks] Token refresh failed:', error.response?.data || error.message);
      throw error;
    }
  }

  // Make authenticated API request
  private async apiRequest<T>(
    tokens: QuickBooksTokens,
    endpoint: string,
    method: 'GET' | 'POST' = 'GET',
    data?: unknown
  ): Promise<T> {
    // Add minorversion parameter for API compatibility
    const separator = endpoint.includes('?') ? '&' : '?';
    const url = `${this.apiBase}/${tokens.realmId}${endpoint}${separator}minorversion=65`;

    console.log('[QuickBooks] API request:', method, endpoint);

    try {
      const response = await axios({
        method,
        url,
        headers: {
          Authorization: `Bearer ${tokens.accessToken}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        data,
      });

      return response.data;
    } catch (error: any) {
      // Log the actual QuickBooks error details
      console.error('[QuickBooks API Error]', {
        endpoint,
        status: error.response?.status,
        fault: error.response?.data?.Fault,
        message: error.response?.data?.Fault?.Error?.[0]?.Message,
        detail: error.response?.data?.Fault?.Error?.[0]?.Detail,
      });
      throw error;
    }
  }

  // Get company info
  async getCompanyInfo(tokens: QuickBooksTokens): Promise<any> {
    return this.apiRequest(tokens, '/companyinfo/' + tokens.realmId);
  }

  // Get Profit and Loss report
  async getProfitAndLoss(
    tokens: QuickBooksTokens,
    startDate: string,
    endDate: string
  ): Promise<any> {
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
    });
    return this.apiRequest(tokens, `/reports/ProfitAndLoss?${params}`);
  }

  // Get Balance Sheet report
  async getBalanceSheet(tokens: QuickBooksTokens, asOfDate: string): Promise<any> {
    const params = new URLSearchParams({
      date: asOfDate,
    });
    return this.apiRequest(tokens, `/reports/BalanceSheet?${params}`);
  }

  // Get Cash Flow report
  async getCashFlow(
    tokens: QuickBooksTokens,
    startDate: string,
    endDate: string
  ): Promise<any> {
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
    });
    return this.apiRequest(tokens, `/reports/CashFlow?${params}`);
  }

  // Get Accounts Receivable Aging
  async getARAgingSummary(tokens: QuickBooksTokens): Promise<any> {
    return this.apiRequest(tokens, '/reports/AgedReceivables');
  }

  // Get Accounts Payable Aging
  async getAPAgingSummary(tokens: QuickBooksTokens): Promise<any> {
    return this.apiRequest(tokens, '/reports/AgedPayables');
  }

  // Query invoices
  async getInvoices(tokens: QuickBooksTokens, limit = 100): Promise<any> {
    const query = encodeURIComponent(`SELECT * FROM Invoice MAXRESULTS ${limit}`);
    return this.apiRequest(tokens, `/query?query=${query}`);
  }

  // Query bills
  async getBills(tokens: QuickBooksTokens, limit = 100): Promise<any> {
    const query = encodeURIComponent(`SELECT * FROM Bill MAXRESULTS ${limit}`);
    return this.apiRequest(tokens, `/query?query=${query}`);
  }

  // Query accounts
  async getAccounts(tokens: QuickBooksTokens): Promise<any> {
    const query = encodeURIComponent('SELECT * FROM Account');
    return this.apiRequest(tokens, `/query?query=${query}`);
  }

  // Get vendor expense report
  async getVendorExpenses(
    tokens: QuickBooksTokens,
    startDate: string,
    endDate: string
  ): Promise<any> {
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
    });
    return this.apiRequest(tokens, `/reports/VendorExpenses?${params}`);
  }

  // Get customer income report
  async getCustomerIncome(
    tokens: QuickBooksTokens,
    startDate: string,
    endDate: string
  ): Promise<any> {
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
    });
    return this.apiRequest(tokens, `/reports/CustomerIncome?${params}`);
  }
}

export const quickbooksService = new QuickBooksService();
