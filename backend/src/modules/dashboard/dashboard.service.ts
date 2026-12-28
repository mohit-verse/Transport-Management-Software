import { pool } from '../../db';
import { AppError } from '../../errors/AppError';
import { logger } from '../../utils/logger';
import { getFinancialSummary, getCredits } from '../reports/reports.service';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const getDashboardData = async (user: any, query: any) => {
  const { fromDate, toDate } = query;

  if (fromDate !== undefined && fromDate !== '' && (typeof fromDate !== 'string' || !ISO_DATE_REGEX.test(fromDate))) {
    throw new AppError('VALIDATION_ERROR', 'fromDate must be in YYYY-MM-DD format.', 400);
  }
  if (toDate !== undefined && toDate !== '' && (typeof toDate !== 'string' || !ISO_DATE_REGEX.test(toDate))) {
    throw new AppError('VALIDATION_ERROR', 'toDate must be in YYYY-MM-DD format.', 400);
  }

  // 1. Business snapshot / Financial position
  // Use existing report service for financial summary
  let financialSummary = { totalIncoming: 0, totalOutgoing: 0, netPnl: 0 };
  try {
    financialSummary = await getFinancialSummary(query);
  } catch (err) {
    logger.warn({ err }, 'Dashboard failed to load financial summary; using zero default');
  }

  let partyCredits = { creditGenerated: 0, creditUtilized: 0, remainingCredit: 0 };
  try {
    partyCredits = await getCredits({});
  } catch (err) {
    logger.warn({ err }, 'Dashboard failed to load party credits; using zero default');
  }

  // Trip stats
  const tripValues: any[] = [];
  let tripDateCondition = '';
  if (fromDate && toDate) {
    tripDateCondition = ` AND trip_date >= $1 AND trip_date <= $2`;
    tripValues.push(fromDate, toDate);
  } else if (fromDate) {
    tripDateCondition = ` AND trip_date >= $1`;
    tripValues.push(fromDate);
  } else if (toDate) {
    tripDateCondition = ` AND trip_date <= $1`;
    tripValues.push(toDate);
  }

  const tripsCount = await pool.query(`SELECT COUNT(*) FROM trips WHERE status != 'CANCELLED' ${tripDateCondition}`, tripValues);
  
  // Needs attention
  const pendingTrips = await pool.query(`
    SELECT COUNT(DISTINCT t.id) FROM trips t
    JOIN trip_pods tp ON tp.trip_id = t.id
    WHERE tp.pod_status = 'PENDING' AND t.status != 'CANCELLED'
  `);
  const unpaidBills = await pool.query(`
    SELECT COUNT(*) FROM bills 
    WHERE bill_status IN ('GENERATED', 'SUBMITTED')
  `);

  // Recent trips
  const recentTrips = await pool.query(`
    SELECT id, trip_number, trip_date, status
    FROM trips
    ORDER BY created_at DESC
    LIMIT 5
  `);

  // Recent payments
  const recentPayments = await pool.query(`
    SELECT id, payment_date, payment_type, amount, payment_status, payment_mode
    FROM payments
    WHERE payment_status = 'ACTIVE'
    ORDER BY created_at DESC
    LIMIT 5
  `);

  // Own-fleet performance (simple count or expense sum)
  const ownFleetTrips = await pool.query(`
    SELECT COUNT(*) FROM trips 
    WHERE vehicle_relationship = 'OWN_FLEET' AND status != 'CANCELLED'
    ${tripDateCondition}
  `, tripValues);

  return {
    header: {
      user: {
        id: user.id,
        name: user.name,
        role: user.role
      }
    },
    businessSnapshot: {
      totalTrips: parseInt(tripsCount.rows[0].count, 10) || 0,
      ownFleetTrips: parseInt(ownFleetTrips.rows[0].count, 10) || 0,
      financialSummary,
      partyCredits
    },
    needsAttention: {
      pendingPodTrips: parseInt(pendingTrips.rows[0].count, 10) || 0,
      unpaidBills: parseInt(unpaidBills.rows[0].count, 10) || 0
    },
    recentTrips: recentTrips.rows,
    recentPayments: recentPayments.rows
  };
};
