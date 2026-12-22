import { query } from '../../db';
import { withTransaction } from '../../db/transaction';
import { AppError } from '../../errors/AppError';
import { createAudit } from '../../utils/audit';

const normalizeOptional = (v: any) => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    return trimmed === '' ? null : trimmed;
  }
  return v;
};

const validateDateOrder = (loadingDate?: string | null, unloadingDate?: string | null) => {
  if (loadingDate && unloadingDate) {
    const ld = new Date(loadingDate).getTime();
    const ud = new Date(unloadingDate).getTime();
    if (!Number.isNaN(ld) && !Number.isNaN(ud) && ud < ld) {
      throw new AppError('BUSINESS_RULE_VIOLATION', 'Unloading date cannot be earlier than loading date.', 422);
    }
  }
};

export const createTrip = async (data: any, userId: string) => {
  return withTransaction(async (client) => {
    if (data.trip_type === 'MARKET' && data.vehicle_relationship === 'OWN_FLEET') {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        'Own Fleet trips must have Trip Type set to Company.',
        422
      );
    }

    // Validate Party exists
    const partyRes = await client.query('SELECT id, party_type, is_active FROM parties WHERE id = $1', [data.party_id]);
    if (partyRes.rows.length === 0) {
      throw new AppError('NOT_FOUND', 'Selected party not found.', 404);
    }

    if (data.vehicle_relationship === 'MARKET') {
      if (!data.market_vehicle_id || !data.vehicle_owner_id) {
        throw new AppError('BUSINESS_RULE_VIOLATION', 'Market trip requires market vehicle and owner.', 422);
      }
      const mvRes = await client.query(
        'SELECT id, vehicle_owner_id FROM market_vehicles WHERE id = $1',
        [data.market_vehicle_id]
      );
      if (mvRes.rows.length === 0) {
        throw new AppError('NOT_FOUND', 'Selected market vehicle not found.', 404);
      }
      if (mvRes.rows[0].vehicle_owner_id !== data.vehicle_owner_id) {
        throw new AppError(
          'BUSINESS_RULE_VIOLATION',
          'Selected market vehicle does not belong to the selected vehicle owner.',
          422
        );
      }
    } else {
      if (!data.own_fleet_vehicle_id) {
        throw new AppError('BUSINESS_RULE_VIOLATION', 'Own fleet trip requires own fleet vehicle.', 422);
      }
      const ofvRes = await client.query(
        `SELECT o.id, o.vehicle_number, o.manual_state,
                EXISTS (
                  SELECT 1 FROM trips t
                  WHERE t.own_fleet_vehicle_id = o.id
                    AND t.status NOT IN ('COMPLETED', 'SETTLED', 'CANCELLED')
                ) AS has_active_trip
         FROM own_fleet_vehicles o
         WHERE o.id = $1`,
        [data.own_fleet_vehicle_id]
      );
      if (ofvRes.rows.length === 0) {
        throw new AppError('NOT_FOUND', 'Selected own fleet vehicle not found.', 404);
      }
      const ofv = ofvRes.rows[0];
      if (ofv.manual_state === 'SOLD_REMOVED') {
        throw new AppError('BUSINESS_RULE_VIOLATION', `Own fleet vehicle ${ofv.vehicle_number} is sold/removed and cannot be assigned to a trip.`, 422);
      }
      if (ofv.manual_state === 'UNDER_MAINTENANCE') {
        throw new AppError('BUSINESS_RULE_VIOLATION', `Own fleet vehicle ${ofv.vehicle_number} is under maintenance and cannot be assigned to a trip.`, 422);
      }
      if (ofv.has_active_trip) {
        throw new AppError('BUSINESS_RULE_VIOLATION', `Own fleet vehicle ${ofv.vehicle_number} is already in an active trip.`, 422);
      }
    }

    const loadingDate = normalizeOptional(data.loading_date) ?? null;
    const unloadingDate = normalizeOptional(data.unloading_date) ?? null;
    validateDateOrder(loadingDate, unloadingDate);

    const normalizedDests = (data.destinations || [])
      .map((d: any) => ({
        from_location: (d.from_location || d.origin || '').trim(),
        to_location: (d.to_location || d.destination || '').trim(),
        distance_km: d.distance_km === '' || d.distance_km === undefined ? null : d.distance_km,
      }))
      .filter((d: any) => d.from_location || d.to_location);

    const fallbackOrigin = (normalizeOptional(data.origin) as string | null) ?? null;
    const fallbackDest = (normalizeOptional(data.destination) as string | null) ?? null;

    if (normalizedDests.length === 0 && (!fallbackOrigin || !fallbackDest)) {
      throw new AppError('VALIDATION_ERROR', 'At least one valid origin and destination is required.', 400);
    }

    const legsToInsert =
      normalizedDests.length > 0
        ? normalizedDests.map((d: any) => ({
            from_location: d.from_location || fallbackOrigin || '',
            to_location: d.to_location || fallbackDest || '',
            distance_km: d.distance_km,
          }))
        : [{ from_location: fallbackOrigin!, to_location: fallbackDest!, distance_km: null }];

    for (const leg of legsToInsert) {
      if (!leg.from_location || !leg.to_location) {
        throw new AppError('VALIDATION_ERROR', 'Each destination leg must have both origin and destination.', 400);
      }
    }

    const tripNumber = data.trip_number || `TRP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const origin = legsToInsert[0].from_location;
    const destination = legsToInsert[legsToInsert.length - 1].to_location;

    const tSql = `
      INSERT INTO trips (
        trip_number, trip_type, vehicle_relationship, party_id, vehicle_owner_id,
        market_vehicle_id, own_fleet_vehicle_id, vehicle_type, driver_name, driver_mobile_number, trip_date,
        loading_date, unloading_date, lr_number, invoice_number,
        status, origin, destination, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19) RETURNING *
    `;
    const tParams = [
      tripNumber,
      data.trip_type,
      data.vehicle_relationship,
      data.party_id,
      data.vehicle_relationship === 'MARKET' ? data.vehicle_owner_id : null,
      data.vehicle_relationship === 'MARKET' ? data.market_vehicle_id : null,
      data.vehicle_relationship === 'OWN_FLEET' ? data.own_fleet_vehicle_id : null,
      normalizeOptional(data.vehicle_type) ?? null,
      normalizeOptional(data.driver_name) ?? null,
      normalizeOptional(data.driver_mobile_number) ?? normalizeOptional(data.driver_mobile) ?? null,
      data.trip_date,
      loadingDate,
      unloadingDate,
      normalizeOptional(data.lr_number) ?? null,
      normalizeOptional(data.invoice_number) ?? null,
      data.status || 'CREATED',
      origin,
      destination,
      userId,
    ];
    const res = await client.query(tSql, tParams);
    const trip = res.rows[0];

    for (let i = 0; i < legsToInsert.length; i++) {
      const d = legsToInsert[i];
      await client.query(
        'INSERT INTO trip_destinations (trip_id, sequence_no, from_location, to_location, distance_km) VALUES ($1, $2, $3, $4, $5)',
        [trip.id, i + 1, d.from_location, d.to_location, d.distance_km ?? null]
      );
    }

    // Initialize financials (receivable_amount / payable_amount are derived automatically by DB triggers)
    const partyFreight = Number(data.freight_amount ?? 0);
    const partyDetention = Number(data.detention_amount ?? 0);
    const partyTds = Number(data.tds_amount ?? 0);
    await client.query(
      'INSERT INTO trip_party_financials (trip_id, freight_amount, detention_amount, tds_amount) VALUES ($1, $2, $3, $4)',
      [trip.id, partyFreight, partyDetention, partyTds]
    );
    if (data.vehicle_relationship === 'MARKET') {
      const ownerFreight = Number(data.owner_freight_amount ?? 0);
      const ownerDetention = Number(data.owner_detention_amount ?? 0);
      await client.query(
        'INSERT INTO trip_vehicle_owner_financials (trip_id, freight_amount, detention_amount) VALUES ($1, $2, $3)',
        [trip.id, ownerFreight, ownerDetention]
      );
    } else if (
      (data.owner_freight_amount !== undefined && Number(data.owner_freight_amount) > 0) ||
      (data.owner_detention_amount !== undefined && Number(data.owner_detention_amount) > 0)
    ) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        'Own Fleet trips do not have vehicle owner payables.',
        422
      );
    }

    // Initialize POD
    await client.query("INSERT INTO trip_pods (trip_id, pod_status) VALUES ($1, 'PENDING')", [trip.id]);

    await createAudit({ entityType: 'TRIP', entityId: trip.id, action: 'CREATE', newState: trip, userId }, client);
    return trip;
  });
};

export const getTripById = async (id: string) => {
  const tripRes = await query(`
    SELECT t.*, 
      p.name as party_name,
      p.party_type as party_type,
      p.primary_mobile as party_mobile,
      p.city as party_city,
      p.state as party_state,
      p.gstin as party_gstin,
      mv.vehicle_number as market_vehicle_number,
      mv.vehicle_type as market_vehicle_type,
      vo.name as vehicle_owner_name,
      vo.mobile_number as vehicle_owner_mobile,
      ofv.vehicle_number as own_fleet_vehicle_number,
      ofv.vehicle_type as own_fleet_vehicle_type
    FROM trips t
    LEFT JOIN parties p ON t.party_id = p.id
    LEFT JOIN market_vehicles mv ON t.market_vehicle_id = mv.id
    LEFT JOIN vehicle_owners vo ON t.vehicle_owner_id = vo.id
    LEFT JOIN own_fleet_vehicles ofv ON t.own_fleet_vehicle_id = ofv.id
    WHERE t.id = $1
  `, [id]);

  if (tripRes.rows.length === 0) {
    throw new AppError('NOT_FOUND', 'Trip not found', 404);
  }
  const trip = tripRes.rows[0];

  const destinationsRes = await query('SELECT * FROM trip_destinations WHERE trip_id = $1 ORDER BY sequence_no ASC', [id]);
  const partyFinancialsRes = await query('SELECT * FROM trip_party_financials WHERE trip_id = $1', [id]);
  const ownerFinancialsRes = await query('SELECT * FROM trip_vehicle_owner_financials WHERE trip_id = $1', [id]);
  const otherChargesRes = await query('SELECT * FROM trip_other_charges WHERE trip_id = $1 ORDER BY created_at ASC', [id]);
  const deductionsRes = await query('SELECT * FROM trip_deductions WHERE trip_id = $1 ORDER BY created_at ASC', [id]);
  const unloadingChargesRes = await query('SELECT * FROM trip_unloading_charges WHERE trip_id = $1 ORDER BY created_at ASC', [id]);

  const podRes = await query('SELECT * FROM trip_pods WHERE trip_id = $1', [id]);
  const issuesRes = await query('SELECT * FROM trip_issues WHERE trip_id = $1 ORDER BY created_at DESC', [id]);

  const billsRes = await query(`
    SELECT DISTINCT b.*
    FROM bills b
    JOIN bill_items bi ON b.id = bi.bill_id
    WHERE bi.trip_id = $1
    ORDER BY b.bill_date DESC, b.created_at DESC
  `, [id]);

  const paymentsRes = await query(`
    SELECT p.*, pa.allocation_amount, pa.allocation_type, pa.allocation_status
    FROM payments p
    JOIN payment_allocations pa ON p.id = pa.payment_id
    WHERE pa.trip_id = $1
    ORDER BY p.payment_date DESC, p.created_at DESC
  `, [id]);

  const documentsRes = await query(`
    SELECT d.*, dl.link_type
    FROM documents d
    JOIN document_links dl ON d.id = dl.document_id
    WHERE dl.entity_type = 'TRIP' AND dl.entity_id = $1
  `, [id]);

  const partyFin = partyFinancialsRes.rows[0] || null;
  const ownerFin = ownerFinancialsRes.rows[0] || null;
  const effectiveVehicleType =
    trip.vehicle_type || trip.market_vehicle_type || trip.own_fleet_vehicle_type || null;

  return {
    ...trip,
    trip_id: trip.trip_number,
    trip_status: trip.status,
    driver_mobile: trip.driver_mobile_number,
    vehicle_number: trip.market_vehicle_number || trip.own_fleet_vehicle_number || null,
    vehicle_type: effectiveVehicleType,
    route_from: trip.origin,
    route_to: trip.destination,
    party: trip.party_id
      ? {
          id: trip.party_id,
          name: trip.party_name,
          party_type: trip.party_type,
          primary_mobile: trip.party_mobile,
          city: trip.party_city,
          state: trip.party_state,
          gstin: trip.party_gstin,
        }
      : null,
    market_vehicle: trip.market_vehicle_id
      ? { id: trip.market_vehicle_id, vehicle_number: trip.market_vehicle_number, vehicle_type: trip.market_vehicle_type }
      : null,
    vehicle_owner: trip.vehicle_owner_id
      ? { id: trip.vehicle_owner_id, owner_name: trip.vehicle_owner_name, name: trip.vehicle_owner_name, mobile_number: trip.vehicle_owner_mobile }
      : null,
    own_fleet_vehicle: trip.own_fleet_vehicle_id
      ? { id: trip.own_fleet_vehicle_id, vehicle_number: trip.own_fleet_vehicle_number, vehicle_type: trip.own_fleet_vehicle_type }
      : null,
    destinations: destinationsRes.rows.map((d: any) => {
      const destCharges = unloadingChargesRes.rows.filter((uc: any) => uc.trip_destination_id === d.id);
      const partyCharge = destCharges.find((uc: any) => uc.side === 'PARTY')?.amount ?? null;
      const ownerCharge = destCharges.find((uc: any) => uc.side === 'VEHICLE_OWNER')?.amount ?? null;
      return {
        ...d,
        unloading_charges: destCharges,
        party_unloading_charge: partyCharge,
        vehicle_owner_unloading_charge: ownerCharge,
        unloading_charge: partyCharge,
      };
    }),
    financials: {
      party: partyFin,
      vehicle_owner: ownerFin,
      other_charges: otherChargesRes.rows,
      deductions: deductionsRes.rows,
      unloading_charges: unloadingChargesRes.rows,
    },
    pod: podRes.rows[0] || null,
    issues: issuesRes.rows,
    bills: billsRes.rows,
    payments: paymentsRes.rows,
    documents: documentsRes.rows,
  };
};

export const getTrips = async (filters: { search?: any; status?: any } = {}) => {
  const conditions: string[] = [];
  const params: any[] = [];

  if (filters.status && typeof filters.status === 'string' && filters.status.trim() !== '') {
    params.push(filters.status.trim().toUpperCase());
    conditions.push(`t.status = $${params.length}`);
  }

  if (filters.search && typeof filters.search === 'string' && filters.search.trim() !== '') {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    conditions.push(`(
      t.trip_number ILIKE $${idx}
      OR COALESCE(t.origin, '') ILIKE $${idx}
      OR COALESCE(t.destination, '') ILIKE $${idx}
      OR COALESCE(t.driver_name, '') ILIKE $${idx}
      OR COALESCE(t.driver_mobile_number, '') ILIKE $${idx}
      OR COALESCE(t.lr_number, '') ILIKE $${idx}
      OR COALESCE(t.invoice_number, '') ILIKE $${idx}
      OR COALESCE(p.name, '') ILIKE $${idx}
      OR COALESCE(mv.vehicle_number, '') ILIKE $${idx}
      OR COALESCE(ofv.vehicle_number, '') ILIKE $${idx}
      OR COALESCE(vo.name, '') ILIKE $${idx}
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query(
    `SELECT t.*,
       p.name AS party_name,
       p.primary_mobile AS party_mobile,
       vo.name AS vehicle_owner_name,
       vo.mobile_number AS vehicle_owner_mobile,
       COALESCE(mv.vehicle_number, ofv.vehicle_number) AS vehicle_number,
       COALESCE(t.vehicle_type, mv.vehicle_type, ofv.vehicle_type) AS vehicle_type,
       t.driver_mobile_number AS driver_mobile,
       t.origin AS route_from,
       t.destination AS route_to,
       t.status AS trip_status,
       pf.freight_amount,
       pf.receivable_amount,
       vf.payable_amount
     FROM trips t
     LEFT JOIN parties p ON t.party_id = p.id
     LEFT JOIN market_vehicles mv ON t.market_vehicle_id = mv.id
     LEFT JOIN own_fleet_vehicles ofv ON t.own_fleet_vehicle_id = ofv.id
     LEFT JOIN vehicle_owners vo ON t.vehicle_owner_id = vo.id
     LEFT JOIN trip_party_financials pf ON pf.trip_id = t.id
     LEFT JOIN trip_vehicle_owner_financials vf ON vf.trip_id = t.id
     ${whereClause}
     ORDER BY t.trip_date DESC, t.created_at DESC`,
    params
  );
  return res.rows;
};

export const updateCoreTrip = async (id: string, data: any, userId: string) => {
  return withTransaction(async (client) => {
    const tripRes = await client.query('SELECT * FROM trips WHERE id = $1', [id]);
    if (tripRes.rows.length === 0) throw new AppError('NOT_FOUND', 'Trip not found', 404);
    const oldTrip = tripRes.rows[0];

    const effectiveLoadingDate =
      data.loading_date !== undefined ? normalizeOptional(data.loading_date) : oldTrip.loading_date;
    const effectiveUnloadingDate =
      data.unloading_date !== undefined ? normalizeOptional(data.unloading_date) : oldTrip.unloading_date;
    validateDateOrder(effectiveLoadingDate, effectiveUnloadingDate);

    // Prepare destination changes first so origin/destination stay synchronized
    let derivedOrigin: string | undefined;
    let derivedDestination: string | undefined;

    if (data.destinations && Array.isArray(data.destinations)) {
      const existingDests = await client.query('SELECT * FROM trip_destinations WHERE trip_id = $1', [id]);
      const existingIds = existingDests.rows.map((r: any) => r.id);

      const newDests = data.destinations;
      const newIds = newDests.filter((d: any) => d.id).map((d: any) => d.id);

      // Ensure provided destination IDs actually belong to this trip
      for (const providedId of newIds) {
        if (!existingIds.includes(providedId)) {
          throw new AppError('VALIDATION_ERROR', 'Referenced destination does not belong to this trip.', 400);
        }
      }

      const toDelete = existingIds.filter((destId: string) => !newIds.includes(destId));
      for (const destId of toDelete) {
        try {
          await client.query('DELETE FROM trip_destinations WHERE id = $1', [destId]);
        } catch (error: any) {
          if (
            error.code === '23503' ||
            error.code === 'P0001' ||
            (error.message && error.message.includes('trip_destinations'))
          ) {
            throw new AppError('BUSINESS_RULE_VIOLATION', 'Cannot remove destination with linked financial records', 400);
          }
          throw error;
        }
      }

      // Shift existing kept rows to temporary sequence numbers to avoid unique (trip_id, sequence_no) collisions during reorder/removal
      const keptDests = newDests.filter((d: any) => d.id);
      for (let i = 0; i < keptDests.length; i++) {
        await client.query(
          'UPDATE trip_destinations SET sequence_no = $1 WHERE id = $2',
          [100000 + i, keptDests[i].id]
        );
      }

      for (let i = 0; i < newDests.length; i++) {
        const dest = newDests[i];
        const seq = i + 1;
        const fromLoc = (dest.from_location || '').trim();
        const toLoc = (dest.to_location || '').trim();
        const dist = dest.distance_km === '' || dest.distance_km === undefined ? null : dest.distance_km;
        if (dest.id) {
          await client.query(
            'UPDATE trip_destinations SET sequence_no = $1, from_location = $2, to_location = $3, distance_km = $4 WHERE id = $5',
            [seq, fromLoc, toLoc, dist, dest.id]
          );
        } else {
          await client.query(
            'INSERT INTO trip_destinations (trip_id, sequence_no, from_location, to_location, distance_km) VALUES ($1, $2, $3, $4, $5)',
            [id, seq, fromLoc, toLoc, dist]
          );
        }
      }

      if (newDests.length > 0) {
        derivedOrigin = (newDests[0].from_location || '').trim();
        derivedDestination = (newDests[newDests.length - 1].to_location || '').trim();
      }
    }

    const updates: string[] = [];
    const values: any[] = [];
    const allowedFields = [
      'driver_name', 'driver_mobile_number', 'vehicle_type', 'lr_number', 'invoice_number', 'trip_date',
      'loading_date', 'unloading_date', 'origin', 'destination',
    ];

    for (const field of allowedFields) {
      let val = data[field];
      if (field === 'origin' && derivedOrigin !== undefined) val = derivedOrigin;
      if (field === 'destination' && derivedDestination !== undefined) val = derivedDestination;
      if (val !== undefined) {
        const normalizedVal = field === 'trip_date' ? val : normalizeOptional(val);
        values.push(normalizedVal);
        updates.push(`${field} = $${values.length}`);
      }
    }

    let updatedTrip = oldTrip;
    if (updates.length > 0) {
      values.push(userId);
      updates.push(`updated_by = $${values.length}`);
      values.push(id);
      const updateQuery = `UPDATE trips SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`;
      const res = await client.query(updateQuery, values);
      updatedTrip = res.rows[0];
    }

    await createAudit(
      { entityType: 'TRIP', entityId: id, action: 'UPDATE_CORE', previousState: oldTrip, newState: updatedTrip, userId },
      client
    );
    return updatedTrip;
  });
};

export const updateStatus = async (id: string, status: string, userId: string) => {
  const existingRes = await query('SELECT * FROM trips WHERE id = $1', [id]);
  if (existingRes.rows.length === 0) throw new AppError('NOT_FOUND', 'Trip not found', 404);
  const res = await query(
    'UPDATE trips SET status = $2, updated_by = $3, updated_at = NOW() WHERE id = $1 RETURNING *',
    [id, status, userId]
  );
  await createAudit(
    { entityType: 'TRIP', entityId: id, action: 'STATUS_UPDATE', previousState: existingRes.rows[0], newState: res.rows[0], userId }
  );
  return res.rows[0];
};

export const updateFinancials = async (id: string, data: any, userId: string) => {
  return withTransaction(async (client) => {
    const t = await client.query('SELECT * FROM trips WHERE id = $1', [id]);
    if (t.rows.length === 0) throw new AppError('NOT_FOUND', 'Trip not found', 404);
    const trip = t.rows[0];

    // Update Party Financials (triggers refresh_trip_financial_cache -> recalculate_trip_financials)
    const pSet: string[] = [];
    const pVals: any[] = [];
    if (data.freight_amount !== undefined) { pVals.push(data.freight_amount); pSet.push(`freight_amount = $${pVals.length}`); }
    if (data.detention_amount !== undefined) { pVals.push(data.detention_amount); pSet.push(`detention_amount = $${pVals.length}`); }
    if (data.tds_amount !== undefined) { pVals.push(data.tds_amount); pSet.push(`tds_amount = $${pVals.length}`); }

    if (pSet.length > 0) {
      await client.query('INSERT INTO trip_party_financials (trip_id) VALUES ($1) ON CONFLICT (trip_id) DO NOTHING', [id]);
      pVals.push(id);
      await client.query(
        `UPDATE trip_party_financials SET ${pSet.join(', ')}, updated_at = NOW() WHERE trip_id = $${pVals.length}`,
        pVals
      );
    }

    // Update Vehicle Owner Financials (Market Trips only)
    const hasOwnerUpdate =
      data.owner_freight_amount !== undefined || data.owner_detention_amount !== undefined;
    if (hasOwnerUpdate) {
      if (trip.vehicle_relationship !== 'MARKET') {
        throw new AppError('BUSINESS_RULE_VIOLATION', 'Own Fleet trips do not have vehicle owner payables.', 422);
      }
      const oSet: string[] = [];
      const oVals: any[] = [];
      if (data.owner_freight_amount !== undefined) { oVals.push(data.owner_freight_amount); oSet.push(`freight_amount = $${oVals.length}`); }
      if (data.owner_detention_amount !== undefined) { oVals.push(data.owner_detention_amount); oSet.push(`detention_amount = $${oVals.length}`); }
      if (oSet.length > 0) {
        await client.query('INSERT INTO trip_vehicle_owner_financials (trip_id) VALUES ($1) ON CONFLICT (trip_id) DO NOTHING', [id]);
        oVals.push(id);
        await client.query(
          `UPDATE trip_vehicle_owner_financials SET ${oSet.join(', ')}, updated_at = NOW() WHERE trip_id = $${oVals.length}`,
          oVals
        );
      }
    }

    if (Array.isArray(data.other_charges) && data.other_charges.length > 0) {
      // trip_other_charges is append-only (no delete trigger); only insert new charges lacking an id
      for (const charge of data.other_charges) {
        if (charge.id) continue;
        const side = charge.side || 'PARTY';
        if (side === 'VEHICLE_OWNER' && trip.vehicle_relationship !== 'MARKET') {
          throw new AppError('BUSINESS_RULE_VIOLATION', 'Own Fleet trips cannot have vehicle owner charges.', 422);
        }
        await client.query(
          'INSERT INTO trip_other_charges (trip_id, side, charge_name, amount, remark, created_by) VALUES ($1, $2, $3, $4, $5, $6)',
          [id, side, charge.charge_name, charge.amount, charge.remark || null, userId]
        );
      }
    }

    const partyRes = await client.query('SELECT * FROM trip_party_financials WHERE trip_id = $1', [id]);
    const ownerRes = await client.query('SELECT * FROM trip_vehicle_owner_financials WHERE trip_id = $1', [id]);

    await createAudit(
      {
        entityType: 'TRIP',
        entityId: id,
        action: 'FINANCIAL_UPDATE',
        newState: { party: partyRes.rows[0] || null, vehicle_owner: ownerRes.rows[0] || null },
        userId,
      },
      client
    );
    return {
      success: true,
      party: partyRes.rows[0] || null,
      vehicle_owner: ownerRes.rows[0] || null,
    };
  });
};

export const createIssue = async (id: string, data: any, userId: string) => {
  const sql = 'INSERT INTO trip_issues (trip_id, issue_type, description, reported_by, status) VALUES ($1, $2, $3, $4, $5) RETURNING *';
  const res = await query(sql, [id, data.issue_type, data.description, userId, 'OPEN']);
  await createAudit({ entityType: 'TRIP_ISSUE', entityId: res.rows[0].id, action: 'CREATE', newState: res.rows[0], userId });
  return res.rows[0];
};
