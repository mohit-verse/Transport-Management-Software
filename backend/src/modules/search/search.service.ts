import { pool } from '../../db';

const EMPTY_SEARCH_RESULT = {
  trips: [],
  parties: [],
  vehicles: [],
  owners: [],
  bills: [],
  payments: []
};

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export const globalSearch = async (user: any, q: string) => {
  const trimmed = (q || '').trim();
  if (!trimmed) {
    return { ...EMPTY_SEARCH_RESULT };
  }

  const role = user?.role;
  const canViewAllCommon = role === 'OWNER' || role === 'STAFF' || role === 'CA';
  const canViewOperations = role === 'OWNER' || role === 'STAFF';

  if (!canViewAllCommon) {
    return { ...EMPTY_SEARCH_RESULT };
  }

  const searchTerm = `%${escapeLikePattern(trimmed)}%`;

  const [trips, parties, ownVehicles, marketVehicles, owners, bills, payments] = await Promise.all([
    canViewOperations
      ? pool.query(`
          SELECT id, trip_number, trip_date, origin, destination, status
          FROM trips
          WHERE trip_number ILIKE $1 ESCAPE '\\'
             OR origin ILIKE $1 ESCAPE '\\'
             OR destination ILIKE $1 ESCAPE '\\'
             OR lr_number ILIKE $1 ESCAPE '\\'
             OR invoice_number ILIKE $1 ESCAPE '\\'
          LIMIT 10
        `, [searchTerm])
      : Promise.resolve({ rows: [] }),

    pool.query(`
      SELECT id, name, primary_mobile, gstin, city, party_type
      FROM parties
      WHERE name ILIKE $1 ESCAPE '\\'
         OR primary_mobile ILIKE $1 ESCAPE '\\'
         OR gstin ILIKE $1 ESCAPE '\\'
         OR city ILIKE $1 ESCAPE '\\'
      LIMIT 10
    `, [searchTerm]),

    canViewOperations
      ? pool.query(`
          SELECT id, vehicle_number, 'OWN' as type
          FROM own_fleet_vehicles
          WHERE vehicle_number ILIKE $1 ESCAPE '\\'
          LIMIT 5
        `, [searchTerm])
      : Promise.resolve({ rows: [] }),

    canViewOperations
      ? pool.query(`
          SELECT id, vehicle_number, 'MARKET' as type
          FROM market_vehicles
          WHERE vehicle_number ILIKE $1 ESCAPE '\\'
          LIMIT 5
        `, [searchTerm])
      : Promise.resolve({ rows: [] }),

    canViewOperations
      ? pool.query(`
          SELECT id, name, mobile_number
          FROM vehicle_owners
          WHERE name ILIKE $1 ESCAPE '\\'
             OR mobile_number ILIKE $1 ESCAPE '\\'
          LIMIT 10
        `, [searchTerm])
      : Promise.resolve({ rows: [] }),

    pool.query(`
      SELECT id, bill_number, bill_date, total_amount, bill_status
      FROM bills
      WHERE bill_number ILIKE $1 ESCAPE '\\'
      LIMIT 10
    `, [searchTerm]),

    pool.query(`
      SELECT id, payment_id, payment_date, payment_type, amount, payment_mode, category, payment_status
      FROM payments
      WHERE payment_id ILIKE $1 ESCAPE '\\'
         OR category ILIKE $1 ESCAPE '\\'
         OR payment_mode ILIKE $1 ESCAPE '\\'
      LIMIT 10
    `, [searchTerm]),
  ]);

  return {
    trips: trips.rows,
    parties: parties.rows,
    vehicles: [...ownVehicles.rows, ...marketVehicles.rows],
    owners: owners.rows,
    bills: bills.rows,
    payments: payments.rows
  };
};
