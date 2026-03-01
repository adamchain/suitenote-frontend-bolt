import { format } from 'date-fns';

export interface ICSEventInput {
  uid: string;
  title: string;
  description?: string;
  location?: string;
  startAt: Date;
  endAt: Date;
  isAllDay?: boolean;
  organizerEmail?: string;
  organizerName?: string;
  conferenceLink?: string;
  conferenceType?: string;
}

/**
 * Generate an ICS (iCalendar) file content for an event
 */
export function generateICS(event: ICSEventInput): string {
  const formatDateUTC = (date: Date): string => {
    return format(date, "yyyyMMdd'T'HHmmss'Z'");
  };

  const formatDateAllDay = (date: Date): string => {
    return format(date, 'yyyyMMdd');
  };

  const escapeText = (text: string): string => {
    return text
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  };

  // Fold long lines (RFC 5545 requires lines to be max 75 octets)
  const foldLine = (line: string): string => {
    const maxLength = 75;
    if (line.length <= maxLength) return line;

    const result: string[] = [];
    let remaining = line;
    let isFirst = true;

    while (remaining.length > 0) {
      const chunk = isFirst ? maxLength : maxLength - 1;
      result.push((isFirst ? '' : ' ') + remaining.substring(0, chunk));
      remaining = remaining.substring(chunk);
      isFirst = false;
    }

    return result.join('\r\n');
  };

  const now = new Date();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Suitenote//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${formatDateUTC(now)}`,
  ];

  // Start and end times
  if (event.isAllDay) {
    lines.push(`DTSTART;VALUE=DATE:${formatDateAllDay(event.startAt)}`);
    lines.push(`DTEND;VALUE=DATE:${formatDateAllDay(event.endAt)}`);
  } else {
    lines.push(`DTSTART:${formatDateUTC(event.startAt)}`);
    lines.push(`DTEND:${formatDateUTC(event.endAt)}`);
  }

  // Title
  lines.push(foldLine(`SUMMARY:${escapeText(event.title)}`));

  // Description - include conference link if available
  let description = event.description || '';
  if (event.conferenceLink) {
    const conferenceLabel = event.conferenceType === 'google_meet' ? 'Google Meet' :
                           event.conferenceType === 'zoom' ? 'Zoom' :
                           event.conferenceType === 'teams' ? 'Microsoft Teams' :
                           'Video Conference';
    description = description
      ? `${description}\\n\\n${conferenceLabel}: ${event.conferenceLink}`
      : `${conferenceLabel}: ${event.conferenceLink}`;
  }
  if (description) {
    lines.push(foldLine(`DESCRIPTION:${escapeText(description)}`));
  }

  // Location
  if (event.location) {
    lines.push(foldLine(`LOCATION:${escapeText(event.location)}`));
  } else if (event.conferenceLink) {
    // Use conference link as location if no physical location
    lines.push(foldLine(`LOCATION:${escapeText(event.conferenceLink)}`));
  }

  // Organizer
  if (event.organizerEmail) {
    const organizerName = event.organizerName || event.organizerEmail.split('@')[0];
    lines.push(foldLine(`ORGANIZER;CN=${escapeText(organizerName)}:mailto:${event.organizerEmail}`));
  }

  // Conference data for Google Meet
  if (event.conferenceLink && event.conferenceType === 'google_meet') {
    lines.push(`X-GOOGLE-CONFERENCE:${event.conferenceLink}`);
  }

  // Status
  lines.push('STATUS:CONFIRMED');
  lines.push('SEQUENCE:0');

  lines.push('END:VEVENT');
  lines.push('END:VCALENDAR');

  return lines.join('\r\n');
}

/**
 * Generate calendar link URLs for different providers
 */
export interface CalendarLinks {
  google: string;
  outlook: string;
  office365: string;
  yahoo: string;
}

export function generateCalendarLinks(event: ICSEventInput): CalendarLinks {
  const formatGoogleDate = (date: Date): string => {
    return format(date, "yyyyMMdd'T'HHmmss'Z'");
  };

  const formatOutlookDate = (date: Date): string => {
    return date.toISOString();
  };

  // Build description with conference link
  let description = event.description || '';
  if (event.conferenceLink) {
    const conferenceLabel = event.conferenceType === 'google_meet' ? 'Google Meet' :
                           event.conferenceType === 'zoom' ? 'Zoom' :
                           event.conferenceType === 'teams' ? 'Microsoft Teams' :
                           'Video Conference';
    description = description
      ? `${description}\n\n${conferenceLabel}: ${event.conferenceLink}`
      : `${conferenceLabel}: ${event.conferenceLink}`;
  }

  const location = event.location || event.conferenceLink || '';

  // Google Calendar
  const googleParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${formatGoogleDate(event.startAt)}/${formatGoogleDate(event.endAt)}`,
    details: description,
    location: location,
  });
  const google = `https://calendar.google.com/calendar/render?${googleParams.toString()}`;

  // Outlook.com (personal)
  const outlookParams = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt: formatOutlookDate(event.startAt),
    enddt: formatOutlookDate(event.endAt),
    body: description,
    location: location,
  });
  const outlook = `https://outlook.live.com/calendar/0/deeplink/compose?${outlookParams.toString()}`;

  // Office 365 (work/school)
  const office365Params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt: formatOutlookDate(event.startAt),
    enddt: formatOutlookDate(event.endAt),
    body: description,
    location: location,
  });
  const office365 = `https://outlook.office.com/calendar/0/deeplink/compose?${office365Params.toString()}`;

  // Yahoo Calendar
  const yahooParams = new URLSearchParams({
    v: '60',
    title: event.title,
    st: formatGoogleDate(event.startAt),
    et: formatGoogleDate(event.endAt),
    desc: description,
    in_loc: location,
  });
  const yahoo = `https://calendar.yahoo.com/?${yahooParams.toString()}`;

  return { google, outlook, office365, yahoo };
}
