import mongoose from 'mongoose';
import { Registration } from '../models/Registration.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/validators.js';
import { getEventCompletenessErrors } from './publishService.js';
import {
  releaseSeatForRegistration,
  reserveSeatForReconfirmation,
} from './registrationService.js';
import { computeRegistrationState } from './registrationState.js';

const FIXED_CORE_KEYS = new Set(['name', 'email', 'phone']);

/**
 * Build a MongoDB filter for listing or exporting event participants.
 * Uses escaped regex across name, email, phone, and registrationId,
 * plus optional ticket category, status, and inclusive createdAt range.
 */
export function buildParticipantFilter(eventId, query = {}) {
  const filter = { eventId };

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }

  if (query.ticketCategoryId) {
    filter.ticketCategoryId = new mongoose.Types.ObjectId(
      query.ticketCategoryId
    );
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { name: regex },
      { email: regex },
      { phone: regex },
      { registrationId: regex },
    ];
  }

  if (query.fromDate || query.toDate) {
    filter.createdAt = {};
    if (query.fromDate) {
      filter.createdAt.$gte = query.fromDate;
    }
    if (query.toDate) {
      filter.createdAt.$lte = query.toDate;
    }
  }

  return filter;
}

/**
 * Compute live event registration stats, per-category breakdown, state,
 * and publish readiness checks.
 */
export async function getEventStats(event) {
  const grouped = await Registration.aggregate([
    { $match: { eventId: event._id } },
    {
      $group: {
        _id: {
          ticketCategoryId: '$ticketCategoryId',
          status: '$status',
        },
        count: { $sum: 1 },
        emailsSent: {
          $sum: { $cond: [{ $eq: ['$emailSent', true] }, 1, 0] },
        },
      },
    },
  ]);

  const confirmedByCategory = new Map();
  let confirmedTotal = 0;
  let cancelledTotal = 0;
  let emailsSentTotal = 0;

  for (const row of grouped) {
    emailsSentTotal += row.emailsSent || 0;
    if (row._id.status === 'confirmed') {
      confirmedTotal += row.count;
      const key = row._id.ticketCategoryId
        ? row._id.ticketCategoryId.toString()
        : '';
      confirmedByCategory.set(
        key,
        (confirmedByCategory.get(key) || 0) + row.count
      );
    } else if (row._id.status === 'cancelled') {
      cancelledTotal += row.count;
    }
  }

  const perCategory = (event.ticketCategories || []).map((cat) => {
    const id = cat._id.toString();
    const registered = confirmedByCategory.get(id) ?? Math.max(0, cat.quantity - cat.remaining);
    return {
      categoryId: id,
      name: cat.name,
      isActive: cat.isActive,
      quantity: cat.quantity,
      registered,
      remaining: cat.remaining,
    };
  });

  const completenessErrors = getEventCompletenessErrors(event);

  return {
    totals: {
      maxRegistrations: event.maxRegistrations ?? 0,
      totalRemaining: event.totalRemaining ?? 0,
      totalRegistered: confirmedTotal,
      cancelledCount: cancelledTotal,
      emailsSent: emailsSentTotal,
    },
    perCategory,
    state: computeRegistrationState(event),
    completeness: {
      valid: completenessErrors.length === 0,
      missing: completenessErrors.map((e) => e.message),
    },
  };
}

/**
 * Paginated participant list scoped strictly to an owned event.
 */
export async function listEventParticipants(event, query) {
  const filter = buildParticipantFilter(event._id, query);
  const page = query.page || 1;
  const limit = Math.min(100, query.limit || 20);
  const skip = (page - 1) * limit;

  const [participants, total] = await Promise.all([
    Registration.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        'registrationId name email phone ticketCategoryId ticketCategoryName status emailSent createdAt'
      )
      .lean(),
    Registration.countDocuments(filter),
  ]);

  return {
    participants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Load one participant's full details (including answers[]) scoped to the owned event.
 */
export async function getEventParticipantDetail(event, idOrCode) {
  const raw = String(idOrCode || '').trim();
  const query = mongoose.Types.ObjectId.isValid(raw)
    ? {
        eventId: event._id,
        $or: [{ _id: raw }, { registrationId: raw.toUpperCase() }],
      }
    : {
        eventId: event._id,
        registrationId: raw.toUpperCase(),
      };

  const participant = await Registration.findOne(query).lean();
  if (!participant) {
    throw new AppError('Participant not found', 404);
  }

  return participant;
}

/**
 * Cancel or restore an existing participant registration while keeping
 * event/ticket seat counters strictly synchronized.
 */
export async function updateEventParticipantStatus(event, idOrCode, nextStatus) {
  const existing = await getEventParticipantDetail(event, idOrCode);

  if (existing.status === nextStatus) {
    return existing;
  }

  if (nextStatus === 'cancelled') {
    // Atomically flip confirmed -> cancelled before releasing 1 seat so double-clicks cannot double-release
    const updated = await Registration.findOneAndUpdate(
      { _id: existing._id, eventId: event._id, status: 'confirmed' },
      { $set: { status: 'cancelled' } },
      { new: true }
    );
    if (!updated) {
      return getEventParticipantDetail(event, idOrCode);
    }

    await releaseSeatForRegistration(event._id, updated.ticketCategoryId);
    return updated;
  }

  // Restoring cancelled -> confirmed requires an available seat reserved atomically
  if (event.status === 'cancelled') {
    throw new AppError('Cannot restore registrations on a cancelled event', 400);
  }

  const reserved = await reserveSeatForReconfirmation(
    event._id,
    existing.ticketCategoryId
  );
  if (!reserved) {
    throw new AppError(
      'Cannot restore registration: no active seats remain in this ticket category or event',
      409
    );
  }

  const updated = await Registration.findOneAndUpdate(
    { _id: existing._id, eventId: event._id, status: 'cancelled' },
    { $set: { status: 'confirmed' } },
    { new: true }
  );

  if (!updated) {
    await releaseSeatForRegistration(event._id, existing.ticketCategoryId);
    return getEventParticipantDetail(event, idOrCode);
  }

  return updated;
}

/**
 * Format a single CSV cell:
 * - Joins array values (checkbox answers) with "; "
 * - Defends against Excel/Sheets formula injection by prefixing =, +, -, @ with '
 * - Applies RFC 4180 quoting when commas, quotes, or newlines are present
 */
export function formatCsvCell(rawValue) {
  let text = Array.isArray(rawValue)
    ? rawValue.map((item) => String(item ?? '')).join('; ')
    : String(rawValue ?? '');

  if (/^[\t\r=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Determine dynamic CSV columns from stored answer label snapshots (preserving
 * historical labels even if fields were renamed/removed) plus current formFields.
 */
export async function resolveCsvDynamicColumns(event, filter) {
  const snapshotRows = await Registration.aggregate([
    { $match: filter },
    { $unwind: '$answers' },
    {
      $group: {
        _id: '$answers.fieldKey',
        label: { $last: '$answers.label' },
      },
    },
  ]);

  const snapshotLabels = new Map(
    snapshotRows.map((row) => [row._id, row.label])
  );

  const columns = [];
  const seenKeys = new Set();

  const sortedFields = [...(event.formFields || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  for (const field of sortedFields) {
    if (FIXED_CORE_KEYS.has(field.key) || seenKeys.has(field.key)) continue;
    seenKeys.add(field.key);
    columns.push({
      key: field.key,
      label: snapshotLabels.get(field.key) || field.label || field.key,
    });
  }

  // Append any historical field keys found in stored answer snapshots
  for (const [key, label] of snapshotLabels.entries()) {
    if (FIXED_CORE_KEYS.has(key) || seenKeys.has(key)) continue;
    seenKeys.add(key);
    columns.push({
      key,
      label: label || key,
    });
  }

  return columns;
}

export function buildCsvRow(cells) {
  return `${cells.map(formatCsvCell).join(',')}\r\n`;
}

/**
 * Stream filtered participants as a UTF-8 BOM CSV download via a Mongoose cursor.
 */
export async function streamParticipantsCsv(event, query, res) {
  const filter = buildParticipantFilter(event._id, query);
  const dynamicColumns = await resolveCsvDynamicColumns(event, filter);

  const safeName = (event.slug || event._id.toString()).replace(
    /[^a-z0-9_-]/gi,
    ''
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="participants-${safeName}.csv"`
  );

  const fixedHeaders = [
    'Registration ID',
    'Name',
    'Email',
    'Phone',
    'Ticket Category',
    'Status',
    'Registered At',
  ];
  const headers = [
    ...fixedHeaders,
    ...dynamicColumns.map((col) => col.label),
  ];

  // Write UTF-8 BOM followed by header row
  res.write(`\uFEFF${buildCsvRow(headers)}`);

  const cursor = Registration.find(filter)
    .sort({ createdAt: -1 })
    .lean()
    .cursor();

  let aborted = false;
  const onClose = () => {
    aborted = true;
    cursor.close().catch(() => {});
  };
  res.on('close', onClose);

  try {
    for await (const doc of cursor) {
      if (aborted) break;

      const answerMap = new Map(
        (doc.answers || []).map((a) => [a.fieldKey, a.value])
      );

      const rowCells = [
        doc.registrationId,
        doc.name,
        doc.email,
        doc.phone || answerMap.get('phone') || '',
        doc.ticketCategoryName,
        doc.status,
        doc.createdAt ? new Date(doc.createdAt).toISOString() : '',
        ...dynamicColumns.map((col) => answerMap.get(col.key) ?? ''),
      ];

      const canContinue = res.write(buildCsvRow(rowCells));
      if (!canContinue) {
        await new Promise((resolve) => res.once('drain', resolve));
      }
    }
  } finally {
    res.off('close', onClose);
    await cursor.close().catch(() => {});
    if (!res.writableEnded) {
      res.end();
    }
  }
}
