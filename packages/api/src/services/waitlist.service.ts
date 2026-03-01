import { WaitlistModel, WaitlistDocument } from '../models';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { AppError } from '../utils/errors';

export interface JoinWaitlistInput {
  email: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  currentPlatforms: string[];
  teamSize: string;
  demoConfig?: string;
}

class WaitlistService {
  async join(input: JoinWaitlistInput): Promise<WaitlistDocument> {
    // Check if email already exists
    const existing = await WaitlistModel.findOne({ email: input.email.toLowerCase() });
    if (existing) {
      throw new AppError('This email is already on the waitlist', 409);
    }

    // Create waitlist entry
    const entry = await WaitlistModel.create({
      email: input.email.toLowerCase(),
      firstName: input.firstName,
      lastName: input.lastName,
      organizationName: input.organizationName,
      currentPlatforms: input.currentPlatforms,
      teamSize: input.teamSize,
      demoConfig: input.demoConfig,
      status: 'pending',
    });

    // Send confirmation email
    await this.sendConfirmationEmail(entry);

    return entry;
  }

  async checkEmail(email: string): Promise<{ onWaitlist: boolean; status?: string }> {
    const entry = await WaitlistModel.findOne({ email: email.toLowerCase() });
    if (!entry) {
      return { onWaitlist: false };
    }
    return { onWaitlist: true, status: entry.status };
  }

  async getByEmail(email: string): Promise<WaitlistDocument | null> {
    return WaitlistModel.findOne({ email: email.toLowerCase() });
  }

  private async sendConfirmationEmail(entry: WaitlistDocument): Promise<void> {
    const content = `
      ${emailTemplate.greeting(entry.firstName)}
      ${emailTemplate.paragraph('Thank you for your interest in Suitenote! We\'ve added you to our waitlist and will notify you as soon as we\'re ready to welcome you aboard.')}
      ${emailTemplate.detailsTable([
        { label: 'Organization', value: entry.organizationName },
        { label: 'Team Size', value: entry.teamSize },
        { label: 'Current Tools', value: entry.currentPlatforms.length > 0 ? entry.currentPlatforms.join(', ') : 'None specified' },
      ])}
      ${emailTemplate.paragraph('We\'re working hard to bring you an amazing experience. In the meantime, keep an eye on your inbox for updates.')}
      ${emailTemplate.paragraph('Best regards,<br>The Suitenote Team')}
    `;

    const htmlBody = emailTemplate.wrap({
      content,
      title: "You're on the list!",
    });

    try {
      await emailService.sendEmail({
        to: entry.email,
        subject: "You're on the Suitenote waitlist!",
        htmlBody,
      });
    } catch (error) {
      // Log but don't fail the waitlist signup if email fails
      console.error('Failed to send waitlist confirmation email:', error);
    }
  }
}

export const waitlistService = new WaitlistService();
