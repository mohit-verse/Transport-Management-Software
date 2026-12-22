-- 004_vehicle_type_and_driver_name.sql
-- Additive, non-breaking nullable columns for Vehicle Type and Trip Driver Name.
-- Preserves all existing tables, constraints, triggers, and historical records.

ALTER TABLE market_vehicles
  ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(100);

ALTER TABLE own_fleet_vehicles
  ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(100);

ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(100),
  ADD COLUMN IF NOT EXISTS driver_name VARCHAR(150);
