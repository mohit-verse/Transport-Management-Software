
import { query } from '../../db';
import { withTransaction } from '../../db/transaction';
import { AppError } from '../../errors/AppError';
import { createAudit } from '../../utils/audit';
import { PoolClient } from 'pg';

export const createParty = async (data: any, userId: string, client?: PoolClient) => {
  const sql = `
    INSERT INTO parties 
    (party_type, name, primary_mobile, full_address, city, state, pin_code, gstin, billing_address, tds_applicable)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *
  `;
  const params = [
    data.party_type,
    data.name,
    data.primary_mobile,
    data.full_address || data.address || null,
    data.city || null,
    data.state || null,
    data.pin_code || null,
    data.gstin || null,
    data.billing_address || null,
    data.tds_applicable !== undefined ? data.tds_applicable : (data.is_tds_applicable !== undefined ? data.is_tds_applicable : false),
  ];
  
  const q = client ? client.query.bind(client) : query;
  const res = await q(sql, params);
  const newParty = res.rows[0];

  await createAudit({
    entityType: 'PARTY',
    entityId: newParty.id,
    action: 'CREATE',
    newState: newParty,
    userId
  }, client);

  return newParty;
};

export const getParties = async () => {
  // Excluding billing_configuration from list as it might be sensitive
  const sql = `
    SELECT 
      pr.id, pr.party_type, pr.name, pr.primary_mobile, pr.city, pr.state, pr.is_active,
      (
          SELECT COALESCE(SUM(b.balance_amount), 0)
          FROM bills b 
          WHERE b.party_id = pr.id AND b.bill_status != 'CANCELLED'
      ) + (
          SELECT COALESCE(SUM(pf.receivable_amount), 0)
          FROM trips t
          JOIN trip_party_financials pf ON pf.trip_id = t.id
          WHERE t.party_id = pr.id AND t.status != 'CANCELLED'
            AND NOT EXISTS (
                SELECT 1 FROM bill_items bi 
                JOIN bills b ON bi.bill_id = b.id
                WHERE bi.trip_id = t.id AND b.bill_status != 'CANCELLED'
            )
      ) - (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN trips t ON pa.trip_id = t.id
          LEFT JOIN payments p ON pa.payment_id = p.id
          WHERE t.party_id = pr.id AND t.status != 'CANCELLED'
            AND pa.allocation_type = 'TRIP'
            AND pa.allocation_status = 'ACTIVE'
            AND (p.payment_status = 'ACTIVE' OR p.id IS NULL)
            AND NOT EXISTS (
                SELECT 1 FROM bill_items bi 
                JOIN bills b ON bi.bill_id = b.id
                WHERE bi.trip_id = t.id AND b.bill_status != 'CANCELLED'
            )
      ) AS current_outstanding,
      (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN payments p ON p.id = pa.payment_id
          WHERE pa.allocation_type = 'CREDIT_GENERATED' 
            AND pa.allocation_status = 'ACTIVE' 
            AND p.payment_status = 'ACTIVE'
            AND p.party_id = pr.id
      ) - (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN payment_allocations source ON source.id = pa.party_credit_source_id
          JOIN payments p ON p.id = source.payment_id
          WHERE pa.allocation_type = 'CREDIT_UTILIZED' 
            AND pa.allocation_status = 'ACTIVE' 
            AND source.allocation_status = 'ACTIVE'
            AND p.payment_status = 'ACTIVE'
            AND p.party_id = pr.id
      ) AS current_credit
    FROM parties pr
    ORDER BY pr.created_at DESC
  `;
  const res = await query(sql);
  return res.rows.map(row => ({
    ...row,
    current_outstanding: parseFloat(row.current_outstanding || '0'),
    current_credit: parseFloat(row.current_credit || '0')
  }));
};

export const getPartyById = async (id: string, client?: any) => {
  const runner = client || { query };
  const res = await runner.query(
    `SELECT * FROM parties WHERE id = $1`,
    [id]
  );
  if (res.rows.length === 0) throw new AppError('NOT_FOUND', 'Party not found', 404);
  const row = res.rows[0];

  const pbcRes = await runner.query(
    `SELECT pbc.*, bt.name as default_template_name
     FROM party_billing_configs pbc
     LEFT JOIN bill_templates bt ON bt.id = pbc.default_template_id
     WHERE pbc.party_id = $1`,
    [id]
  );
  const pbcRow = (pbcRes && pbcRes.rows && pbcRes.rows[0]) || {};
  const billingConfig = {
    billing_mode: pbcRow.billing_mode || 'INDIVIDUAL',
    default_template_id: pbcRow.default_template_id || null,
    default_template_name: pbcRow.default_template_name || null,
    tds_treatment: pbcRow.tds_treatment || null,
    required_fields: pbcRow.required_fields || {},
    numbering_series_policy: pbcRow.numbering_series_policy || {}
  };
  return {
    ...row,
    billing_config: billingConfig,
    billing_configuration: billingConfig
  };
};


export const getPartyFinancials = async (id: string) => {
  // Financial position
  const finSql = `
    SELECT 
      (
        SELECT COALESCE(SUM(b.total_amount), 0)
        FROM bills b 
        WHERE b.party_id = $1 AND b.bill_status != 'CANCELLED'
      ) + (
        SELECT COALESCE(SUM(pf.receivable_amount), 0)
        FROM trips t
        JOIN trip_party_financials pf ON pf.trip_id = t.id
        WHERE t.party_id = $1 AND t.status != 'CANCELLED'
          AND NOT EXISTS (
              SELECT 1 FROM bill_items bi 
              JOIN bills b ON bi.bill_id = b.id
              WHERE bi.trip_id = t.id AND b.bill_status != 'CANCELLED'
          )
      ) AS total_receivable,
      
      (
        SELECT COALESCE(SUM(p.amount), 0)
        FROM payments p
        WHERE p.party_id = $1 AND p.payment_status = 'ACTIVE' AND p.payment_type = 'INCOMING'
      ) AS amount_received,
      
      (
        SELECT COALESCE(SUM(pf.tds_amount), 0)
        FROM trips t
        JOIN trip_party_financials pf ON pf.trip_id = t.id
        WHERE t.party_id = $1 AND t.status != 'CANCELLED'
      ) AS tds_amount,
      
      (
        SELECT COALESCE(SUM(td.amount), 0)
        FROM trips t
        JOIN trip_deductions td ON td.trip_id = t.id
        WHERE t.party_id = $1 AND t.status != 'CANCELLED' AND td.side = 'PARTY'
      ) AS deductions
  `;
  const finRes = await query(finSql, [id]);
  const fin = finRes.rows[0];
  
  const outSql = `
    SELECT 
      (
          SELECT COALESCE(SUM(b.balance_amount), 0)
          FROM bills b 
          WHERE b.party_id = $1 AND b.bill_status != 'CANCELLED'
      ) + (
          SELECT COALESCE(SUM(pf.receivable_amount), 0)
          FROM trips t
          JOIN trip_party_financials pf ON pf.trip_id = t.id
          WHERE t.party_id = $1 AND t.status != 'CANCELLED'
            AND NOT EXISTS (
                SELECT 1 FROM bill_items bi 
                JOIN bills b ON bi.bill_id = b.id
                WHERE bi.trip_id = t.id AND b.bill_status != 'CANCELLED'
            )
      ) - (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN trips t ON pa.trip_id = t.id
          LEFT JOIN payments p ON pa.payment_id = p.id
          WHERE t.party_id = $1 AND t.status != 'CANCELLED'
            AND pa.allocation_type = 'TRIP'
            AND pa.allocation_status = 'ACTIVE'
            AND (p.payment_status = 'ACTIVE' OR p.id IS NULL)
            AND NOT EXISTS (
                SELECT 1 FROM bill_items bi 
                JOIN bills b ON bi.bill_id = b.id
                WHERE bi.trip_id = t.id AND b.bill_status != 'CANCELLED'
            )
      ) AS current_outstanding
  `;
  const outRes = await query(outSql, [id]);
  
  const credSql = `
    SELECT 
      (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN payments p ON p.id = pa.payment_id
          WHERE pa.allocation_type = 'CREDIT_GENERATED' 
            AND pa.allocation_status = 'ACTIVE' 
            AND p.payment_status = 'ACTIVE'
            AND p.party_id = $1
      ) AS credit_generated,
      (
          SELECT COALESCE(SUM(pa.allocation_amount), 0)
          FROM payment_allocations pa
          JOIN payment_allocations source ON source.id = pa.party_credit_source_id
          JOIN payments p ON p.id = source.payment_id
          WHERE pa.allocation_type = 'CREDIT_UTILIZED' 
            AND pa.allocation_status = 'ACTIVE' 
            AND source.allocation_status = 'ACTIVE'
            AND p.payment_status = 'ACTIVE'
            AND p.party_id = $1
      ) AS credit_utilized
  `;
  const credRes = await query(credSql, [id]);
  const cred = credRes.rows[0];
  const creditGen = parseFloat(cred.credit_generated || '0');
  const creditUtil = parseFloat(cred.credit_utilized || '0');

  return {
    financialPosition: {
      totalReceivable: parseFloat(fin.total_receivable || '0'),
      amountReceived: parseFloat(fin.amount_received || '0'),
      tds: parseFloat(fin.tds_amount || '0'),
      deductions: parseFloat(fin.deductions || '0'),
      outstanding: parseFloat(outRes.rows[0].current_outstanding || '0')
    },
    creditPosition: {
      creditGenerated: creditGen,
      creditUtilized: creditUtil,
      creditRemaining: creditGen - creditUtil,
      currentCredit: creditGen - creditUtil
    },
    tdsInformation: {
      totalTdsDeducted: parseFloat(fin.tds_amount || '0')
    }
  };
};

export const getPartyTrips = async (id: string, limit = 10) => {
  const res = await query('SELECT * FROM trips WHERE party_id = $1 ORDER BY trip_date DESC, created_at DESC LIMIT $2', [id, limit]);
  return res.rows;
};

export const getPartyBills = async (id: string, limit = 10) => {
  const res = await query('SELECT * FROM bills WHERE party_id = $1 ORDER BY bill_date DESC, created_at DESC LIMIT $2', [id, limit]);
  return res.rows;
};

export const getPartyPayments = async (id: string, limit = 25) => {
  const res = await query(
    `SELECT
       p.*,
       COALESCE((
         SELECT SUM(pa.allocation_amount)
         FROM payment_allocations pa
         WHERE pa.payment_id = p.id
           AND pa.allocation_type = 'CREDIT_GENERATED'
           AND pa.allocation_status = 'ACTIVE'
       ), 0) AS credit_generated,
       COALESCE((
         SELECT SUM(pa.allocation_amount)
         FROM payment_allocations pa
         WHERE pa.payment_id = p.id
           AND pa.allocation_type <> 'CREDIT_GENERATED'
           AND pa.allocation_status = 'ACTIVE'
       ), 0) AS allocated_amount
     FROM payments p
     WHERE p.party_id = $1 AND p.payment_type = 'INCOMING'
     ORDER BY p.payment_date DESC, p.created_at DESC
     LIMIT $2`,
    [id, limit]
  );
  return res.rows.map((r: any) => ({
    ...r,
    amount: parseFloat(r.amount || '0'),
    credit_generated: parseFloat(r.credit_generated || '0'),
    allocated_amount: parseFloat(r.allocated_amount || '0'),
  }));
};

export const updateParty = async (id: string, data: any, userId: string) => {
  const existing = await getPartyById(id);
  
  const fields = Object.keys(data).filter(k => data[k] !== undefined);
  if (fields.length === 0) return existing;

  const setClause = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
  const values = fields.map(f => data[f]);
  
  const sql = `UPDATE parties SET ${setClause}, updated_at = NOW() WHERE id = $1 RETURNING *`;
  const res = await query(sql, [id, ...values]);
  const updated = res.rows[0];

  await createAudit({
    entityType: 'PARTY',
    entityId: id,
    action: 'UPDATE',
    previousState: existing,
    newState: updated,
    userId
  });

  return updated;
};

export const updateBillingConfig = async (id: string, configInput: any, userId: string) => {
  return withTransaction(async (client) => {
    const existing = await getPartyById(id, client);
    const existingConfig = existing.billing_configuration || {};

    // Extract either from nested billing_configuration or direct properties
    const cfg = configInput?.billing_configuration || configInput || {};
    const billing_mode = cfg.billing_mode !== undefined ? cfg.billing_mode : (existingConfig.billing_mode || 'INDIVIDUAL');
    const default_template_id = cfg.default_template_id !== undefined ? cfg.default_template_id : (existingConfig.default_template_id || null);
    const tds_treatment = cfg.tds_treatment !== undefined ? cfg.tds_treatment : (existingConfig.tds_treatment || null);
    const required_fields = cfg.required_fields !== undefined ? cfg.required_fields : (existingConfig.required_fields || {});
    const numbering_series_policy = cfg.numbering_series_policy !== undefined ? cfg.numbering_series_policy : (existingConfig.numbering_series_policy || {});

    // Validate default_template_id if provided
    if (default_template_id) {
      const tCheck = await client.query('SELECT id, name FROM bill_templates WHERE id = $1', [default_template_id]);
      if (tCheck.rowCount === 0) {
        throw new AppError('VALIDATION_ERROR', 'Referenced default billing template not found', 400);
      }
    }

    const sql = `
      INSERT INTO party_billing_configs (party_id, billing_mode, default_template_id, tds_treatment, required_fields, numbering_series_policy, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, now())
      ON CONFLICT (party_id) DO UPDATE SET
        billing_mode = EXCLUDED.billing_mode,
        default_template_id = EXCLUDED.default_template_id,
        tds_treatment = EXCLUDED.tds_treatment,
        required_fields = EXCLUDED.required_fields,
        numbering_series_policy = EXCLUDED.numbering_series_policy,
        updated_at = now()
      RETURNING *
    `;
    const res = await client.query(sql, [id, billing_mode, default_template_id, tds_treatment, required_fields, numbering_series_policy]);
    const updatedConfig = res.rows[0];

    const updatedParty = await getPartyById(id, client);

    await createAudit({
      entityType: 'PARTY_BILLING_CONFIG',
      entityId: id,
      action: 'UPDATE_BILLING_CONFIG',
      previousState: existing.billing_config,
      newState: updatedConfig,
      userId
    }, client);

    return updatedParty;
  });
};


export const getAvailableCredits = async (partyId: string) => {
  await getPartyById(partyId);

  const sql = `
    SELECT 
      pa.id AS credit_allocation_id,
      pa.payment_id,
      p.payment_id AS payment_id_code,
      p.payment_date,
      p.party_id,
      pa.allocation_amount AS generated_amount,
      COALESCE(
        (SELECT SUM(u.allocation_amount) 
         FROM payment_allocations u 
         WHERE u.party_credit_source_id = pa.id 
           AND u.allocation_type = 'CREDIT_UTILIZED' 
           AND u.allocation_status = 'ACTIVE'), 
        0
      ) AS utilized_amount,
      (
        pa.allocation_amount - COALESCE(
          (SELECT SUM(u.allocation_amount) 
           FROM payment_allocations u 
           WHERE u.party_credit_source_id = pa.id 
             AND u.allocation_type = 'CREDIT_UTILIZED' 
             AND u.allocation_status = 'ACTIVE'), 
          0
        )
      ) AS remaining_amount,
      pa.created_at
    FROM payment_allocations pa
    JOIN payments p ON p.id = pa.payment_id
    WHERE pa.allocation_type = 'CREDIT_GENERATED'
      AND pa.allocation_status = 'ACTIVE'
      AND p.payment_status = 'ACTIVE'
      AND p.party_id = $1
    ORDER BY p.payment_date ASC, pa.created_at ASC
  `;
  const res = await query(sql, [partyId]);
  return res.rows.filter((r: any) => parseFloat(r.remaining_amount) > 0);
};
