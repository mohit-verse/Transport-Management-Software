import { pool } from '../../db';

export const globalSearch = async (user: any, q: string) => {
  const trimmed = (q || '').trim();
  if (!trimmed) {
    return {
      trips: [],
      parties: [],
      vehicles: [],
      owners: [],
      bills: [],
      payments: []
    };
  }

  const searchTerm = `%${trimmed}%`;
  const role = user?.role;

  // Trips (origin, destination, lr_number, invoice_number match 001_initial_schema.sql)
  const trips = role === 'CA'
    ? { rows: [] }
    : await pool.query(`
        SELECT id, trip_number, trip_date, origin, destination, status
        FROM trips
        WHERE trip_number ILIKE $1
           OR origin ILIKE $1
           OR destination ILIKE $1
           OR lr_number ILIKE $1
           OR invoice_number ILIKE $1
        LIMIT 10
      `, [searchTerm]);

  // Parties (primary_mobile, gstin, city match 001_initial_schema.sql)
  const parties = await pool.query(`
    SELECT id, name, primary_mobile, gstin, city, party_type
    FROM parties
    WHERE name ILIKE $1
       OR primary_mobile ILIKE $1
       OR gstin ILIKE $1
       OR city ILIKE $1
    LIMIT 10
  `, [searchTerm]);

  // Vehicles (Own Fleet restricted from CA per App.tsx routes; Market Vehicles visible to all roles)
  const ownVehicles = role === 'CA'
    ? { rows: [] }
    : await pool.query(`
        SELECT id, vehicle_number, 'OWN' as type
        FROM own_fleet_vehicles
        WHERE vehicle_number ILIKE $1
        LIMIT 5
      `, [searchTerm]);

  const marketVehicles = await pool.query(`
    SELECT id, vehicle_number, 'MARKET' as type
    FROM market_vehicles
    WHERE vehicle_number ILIKE $1
    LIMIT 5
  `, [searchTerm]);

  // Owners (vehicle_owners has id, name, mobile_number — no pan_number column)
  const owners = role === 'CA'
    ? { rows: [] }
    : await pool.query(`
        SELECT id, name, mobile_number
        FROM vehicle_owners
        WHERE name ILIKE $1 OR mobile_number ILIKE $1
        LIMIT 10
      `, [searchTerm]);

  // Bills
  const bills = await pool.query(`
    SELECT id, bill_number, bill_date, total_amount, bill_status
    FROM bills
    WHERE bill_number ILIKE $1
    LIMIT 10
  `, [searchTerm]);

  // Payments
  const payments = await pool.query(`
    SELECT id, payment_id, payment_date, payment_type, amount, payment_mode, category, payment_status
    FROM payments
    WHERE payment_id ILIKE $1 OR category ILIKE $1 OR payment_mode ILIKE $1
    LIMIT 10
  `, [searchTerm]);

  return {
    trips: trips.rows,
    parties: parties.rows,
    vehicles: [...ownVehicles.rows, ...marketVehicles.rows],
    owners: owners.rows,
    bills: bills.rows,
    payments: payments.rows
  };
};
