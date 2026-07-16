import nodemailer, { Transporter } from 'nodemailer';
import config from '../config/env';

// -----------------------------------------------------------------------
// Transporter singleton
// -----------------------------------------------------------------------

let _transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (_transporter) return _transporter;

  _transporter = nodemailer.createTransport({
    host: config.email.smtp.host,
    port: config.email.smtp.port,
    secure: config.email.smtp.port === 465, // true for 465, false for 587
    auth: {
      user: config.email.smtp.user,
      pass: config.email.smtp.pass,
    },
  });

  return _transporter;
}

// -----------------------------------------------------------------------
// HTML template helpers
// -----------------------------------------------------------------------

function baseTemplate(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background: #f5f5f5; font-family: Arial, sans-serif; color: #333; }
    .wrapper { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,.08); }
    .header { background: #1a56db; padding: 24px 32px; }
    .header h1 { margin: 0; color: #fff; font-size: 20px; }
    .body { padding: 32px; }
    .otp-box { background: #f0f4ff; border: 2px solid #1a56db; border-radius: 6px; text-align: center; padding: 20px; margin: 24px 0; font-size: 36px; letter-spacing: 12px; font-weight: bold; color: #1a56db; }
    .footer { background: #f5f5f5; padding: 16px 32px; font-size: 12px; color: #888; text-align: center; }
    p { line-height: 1.6; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header"><h1>Customer Portal</h1></div>
    <div class="body">${bodyHtml}</div>
    <div class="footer">This email was sent automatically. Please do not reply.</div>
  </div>
</body>
</html>`;
}

// -----------------------------------------------------------------------
// sendOTP
// -----------------------------------------------------------------------

const OTP_SUBJECTS: Record<string, string> = {
  password_reset: 'Your Password Reset Code',
  password_setup: 'Set Up Your Password',
  alternate_email_confirm: 'Confirm Your New Email Address',
};

const OTP_INTROS: Record<string, string> = {
  password_reset: 'You requested a password reset. Use the code below to continue.',
  password_setup:
    'Your account was created by a representative. Use the code below to set your password.',
  alternate_email_confirm:
    'You requested to add or change an alternate email address. Enter the code below to confirm.',
};

export async function sendOTP(
  to: string,
  otp: string,
  purpose: 'password_reset' | 'password_setup' | 'alternate_email_confirm'
): Promise<void> {
  const subject = OTP_SUBJECTS[purpose] ?? 'Your Verification Code';
  const intro = OTP_INTROS[purpose] ?? 'Your one-time code is:';

  const html = baseTemplate(
    subject,
    `<p>Hi,</p>
     <p>${intro}</p>
     <div class="otp-box">${otp}</div>
     <p>This code is valid for <strong>10 minutes</strong>.</p>
     <p>If you did not request this, you can safely ignore this email.</p>`
  );

  await getTransporter().sendMail({
    from: config.email.from,
    to,
    subject,
    html,
    text: `Your verification code is: ${otp}. It expires in 10 minutes.`,
  });
}

// -----------------------------------------------------------------------
// sendAlternateEmailNotification (notify primary that a change was requested)
// -----------------------------------------------------------------------

export async function sendAlternateEmailNotification(
  primaryEmail: string,
  maskedNewEmail: string
): Promise<void> {
  const subject = 'Alternate Email Change Requested';
  const html = baseTemplate(
    subject,
    `<p>Hi,</p>
     <p>We received a request to add or change the alternate email address on your account to <strong>${maskedNewEmail}</strong>.</p>
     <p>A confirmation code has been sent to the new address. Once confirmed, your alternate email will be updated.</p>
     <p>If you did not make this request, please contact support immediately.</p>`
  );

  await getTransporter().sendMail({
    from: config.email.from,
    to: primaryEmail,
    subject,
    html,
    text: `A request was made to add alternate email ${maskedNewEmail} to your account. If this was not you, contact support immediately.`,
  });
}

// -----------------------------------------------------------------------
// sendAlternateEmailConfirmedNotification (notify primary that change succeeded)
// -----------------------------------------------------------------------

export async function sendAlternateEmailConfirmedNotification(
  primaryEmail: string,
  maskedNewEmail: string
): Promise<void> {
  const subject = 'Alternate Email Updated';
  const html = baseTemplate(
    subject,
    `<p>Hi,</p>
     <p>Your alternate email address has been successfully updated to <strong>${maskedNewEmail}</strong>.</p>
     <p>If you did not make this change, please contact support immediately.</p>`
  );

  await getTransporter().sendMail({
    from: config.email.from,
    to: primaryEmail,
    subject,
    html,
    text: `Your alternate email has been updated to ${maskedNewEmail}. If this was not you, contact support immediately.`,
  });
}

// -----------------------------------------------------------------------
// sendCaseConfirmation
// -----------------------------------------------------------------------

export async function sendCaseConfirmation(
  to: string,
  caseNumber: string
): Promise<void> {
  const subject = `Support Case #${caseNumber} Created`;
  const html = baseTemplate(
    subject,
    `<p>Hi,</p>
     <p>Your support case has been successfully created.</p>
     <table style="border-collapse:collapse;margin:16px 0;">
       <tr><td style="padding:8px 16px 8px 0;font-weight:bold;">Case Number:</td><td style="padding:8px 0;">${caseNumber}</td></tr>
     </table>
     <p>A support agent will review your request and contact you shortly.</p>
     <p>Thank you for your patience.</p>`
  );

  await getTransporter().sendMail({
    from: config.email.from,
    to,
    subject,
    html,
    text: `Your support case #${caseNumber} has been created. A support agent will contact you shortly.`,
  });
}
