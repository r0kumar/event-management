import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { Registration } from '../models/Registration.js';

/**
 * Escape HTML special characters before interpolating user/event strings into email HTML.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateForEmail(dateValue, timezone = 'Asia/Kolkata') {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || 'Asia/Kolkata',
    }).format(new Date(dateValue));
  } catch {
    return new Date(dateValue).toISOString();
  }
}

export function createMailTransporter() {
  if (!env.smtp.host) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    ...(env.smtp.user
      ? {
          auth: {
            user: env.smtp.user,
            pass: env.smtp.pass,
          },
        }
      : {}),
  });
}

/**
 * Build confirmation email text and HTML bodies with all interpolated values escaped.
 */
export function buildConfirmationEmailContent(registration, event) {
  const startLabel = formatDateForEmail(event.startAt, event.timezone);
  const locationLabel =
    event.mode === 'online'
      ? event.onlineLink || 'Online Event'
      : [event.venue?.name, event.venue?.address].filter(Boolean).join(', ') ||
        'Venue TBD';

  const text = [
    `Hi ${registration.name},`,
    '',
    `Your registration for ${event.name} is confirmed!`,
    '',
    `Registration ID: ${registration.registrationId}`,
    `Ticket Category: ${registration.ticketCategoryName}`,
    `When: ${startLabel} (${event.timezone || 'Asia/Kolkata'})`,
    `Where: ${locationLabel}`,
    '',
    'Please keep your Registration ID handy for check-in.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #4f46e5; margin-bottom: 8px;">Registration Confirmed</h2>
      <p>Hi <strong>${escapeHtml(registration.name)}</strong>,</p>
      <p>You are registered for <strong>${escapeHtml(event.name)}</strong>.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border: 1px solid #e2e8f0;">
        <tr>
          <td style="padding: 8px 12px; font-weight: bold;">Registration ID</td>
          <td style="padding: 8px 12px; font-family: monospace;">${escapeHtml(registration.registrationId)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: bold;">Ticket</td>
          <td style="padding: 8px 12px;">${escapeHtml(registration.ticketCategoryName)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: bold;">Date &amp; Time</td>
          <td style="padding: 8px 12px;">${escapeHtml(startLabel)} (${escapeHtml(event.timezone || 'Asia/Kolkata')})</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: bold;">Location</td>
          <td style="padding: 8px 12px;">${escapeHtml(locationLabel)}</td>
        </tr>
      </table>
      <p style="font-size: 12px; color: #64748b;">Keep your Registration ID for check-in.</p>
    </div>
  `.trim();

  return {
    subject: `Registration Confirmed: ${event.name} (${registration.registrationId})`,
    text,
    html,
  };
}

/**
 * Send registration confirmation email via Nodemailer SMTP.
 * Updates registration.emailSent = true on delivery, and catches all failures
 * so email delivery errors never fail or roll back a confirmed registration.
 */
export async function sendRegistrationConfirmationEmail(registration, event) {
  try {
    const transporter = createMailTransporter();
    if (!transporter) {
      return false;
    }

    const { subject, text, html } = buildConfirmationEmailContent(
      registration,
      event
    );

    await transporter.sendMail({
      from: env.smtp.from,
      to: registration.email,
      subject,
      text,
      html,
    });

    await Registration.updateOne(
      { _id: registration._id },
      { $set: { emailSent: true } }
    );
    registration.emailSent = true;
    return true;
  } catch (err) {
    console.warn(
      `[email] Failed to send confirmation for ${registration.registrationId}:`,
      err.message
    );
    return false;
  }
}
