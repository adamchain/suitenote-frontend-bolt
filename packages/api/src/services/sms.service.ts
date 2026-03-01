import twilio from 'twilio';
import { config } from '../config';

class SmsService {
  private client: twilio.Twilio | null = null;

  private getClient(): twilio.Twilio | null {
    if (this.client) return this.client;

    const { accountSid, authToken } = config.twilio;
    if (!accountSid || !authToken) {
      return null;
    }

    this.client = twilio(accountSid, authToken);
    return this.client;
  }

  // Format phone to E.164 (e.g., +14845712062)
  formatPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('1') && digits.length === 11) {
      return `+${digits}`;
    }
    if (digits.length === 10) {
      return `+1${digits}`;
    }
    return phone.startsWith('+') ? phone : `+${digits}`;
  }

  async sendSms(to: string, body: string): Promise<boolean> {
    const client = this.getClient();
    const formattedTo = this.formatPhone(to);

    if (!client || !config.twilio.phoneNumber) {
      console.log(`[DEV] SMS to ${formattedTo}: ${body}`);
      return false;
    }

    try {
      console.log(`[SMS] Sending to ${formattedTo} from ${config.twilio.phoneNumber}`);
      await client.messages.create({
        body,
        from: config.twilio.phoneNumber,
        to: formattedTo,
      });
      console.log(`[SMS] Sent successfully to ${formattedTo}`);
      return true;
    } catch (error: any) {
      console.error(`[SMS] Failed to send to ${formattedTo}:`, error?.message || error);
      return false;
    }
  }

  // Send OTP using Twilio Verify service
  async sendVerifyOtp(phone: string): Promise<boolean> {
    const client = this.getClient();
    const formattedPhone = this.formatPhone(phone);

    if (!client || !config.twilio.verifyServiceSid) {
      console.log(`[DEV] Verify OTP requested for ${formattedPhone}`);
      return false;
    }

    try {
      console.log(`[Verify] Sending OTP to ${formattedPhone}`);
      await client.verify.v2
        .services(config.twilio.verifyServiceSid)
        .verifications.create({ to: formattedPhone, channel: 'sms' });
      console.log(`[Verify] OTP sent successfully to ${formattedPhone}`);
      return true;
    } catch (error: any) {
      console.error(`[Verify] Failed to send OTP to ${formattedPhone}:`, error?.message || error);
      return false;
    }
  }

  // Verify OTP code using Twilio Verify service
  async checkVerifyOtp(phone: string, code: string): Promise<boolean> {
    const client = this.getClient();
    const formattedPhone = this.formatPhone(phone);

    if (!client || !config.twilio.verifyServiceSid) {
      console.log(`[DEV] Verify check for ${formattedPhone}: ${code}`);
      return false;
    }

    try {
      console.log(`[Verify] Checking OTP for ${formattedPhone}`);
      const verification = await client.verify.v2
        .services(config.twilio.verifyServiceSid)
        .verificationChecks.create({ to: formattedPhone, code });

      console.log(`[Verify] Check result for ${formattedPhone}: ${verification.status}`);
      return verification.status === 'approved';
    } catch (error: any) {
      console.error(`[Verify] Failed to check OTP for ${formattedPhone}:`, error?.message || error);
      return false;
    }
  }
}

export const smsService = new SmsService();
