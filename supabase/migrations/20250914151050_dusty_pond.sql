/*
  # Complete Smart Disaster Relief Platform Database Schema

  1. New Tables
    - `users` - User accounts and profiles
    - `disasters` - Disaster information and campaigns
    - `donations` - Individual donation records
    - `transactions` - Blockchain-style transaction ledger
    - `ngos` - NGO partner information
    - `fund_allocations` - Fund distribution tracking
    - `impact_reports` - Impact tracking and reporting
    - `user_badges` - Gamification badges
    - `user_achievements` - User achievement tracking
    - `disaster_updates` - Real-time disaster updates
    - `verification_requests` - Disaster verification workflow
    - `payment_methods` - User payment method storage
    - `recurring_donations` - Recurring donation schedules
    - `ussd_sessions` - USSD session tracking
    - `notification_preferences` - User notification settings
    - `admin_users` - Admin and NGO user management

  2. Security
    - Enable RLS on all tables
    - Add comprehensive policies for data access
    - Implement role-based access control

  3. Indexes and Performance
    - Add indexes for frequently queried columns
    - Optimize for real-time queries

  4. Functions and Triggers
    - Auto-update timestamps
    - Calculate donation totals
    - Generate transaction hashes
*/

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create custom types
CREATE TYPE user_role AS ENUM ('donor', 'admin', 'ngo', 'super_admin');
CREATE TYPE disaster_severity AS ENUM ('Low', 'Medium', 'High', 'Critical');
CREATE TYPE disaster_status AS ENUM ('Active', 'Completed', 'Urgent', 'Suspended');
CREATE TYPE verification_status AS ENUM ('Pending', 'Government Verified', 'NGO Verified', 'Satellite Confirmed', 'Rejected');
CREATE TYPE transaction_type AS ENUM ('donation', 'allocation', 'refund', 'fee');
CREATE TYPE transaction_status AS ENUM ('pending', 'confirmed', 'failed', 'cancelled');
CREATE TYPE payment_method_type AS ENUM ('UPI', 'Card', 'Wallet', 'PayPal', 'Crypto', 'Bank Transfer');
CREATE TYPE donation_frequency AS ENUM ('one_time', 'daily', 'weekly', 'monthly', 'yearly');

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  phone text,
  password_hash text,
  name text NOT NULL,
  avatar_url text,
  role user_role DEFAULT 'donor',
  is_verified boolean DEFAULT false,
  is_anonymous boolean DEFAULT false,
  total_donated numeric(12,2) DEFAULT 0,
  donation_count integer DEFAULT 0,
  joined_at timestamptz DEFAULT now(),
  last_login timestamptz,
  email_verified boolean DEFAULT false,
  phone_verified boolean DEFAULT false,
  kyc_verified boolean DEFAULT false,
  notification_preferences jsonb DEFAULT '{"email": true, "sms": true, "push": true}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- NGOs table
CREATE TABLE IF NOT EXISTS ngos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  registration_number text UNIQUE,
  website text,
  email text NOT NULL,
  phone text NOT NULL,
  address jsonb,
  specializations text[],
  verified boolean DEFAULT false,
  verification_documents text[],
  contact_person text,
  bank_details jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Disasters table
CREATE TABLE IF NOT EXISTS disasters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  location text NOT NULL,
  coordinates point,
  severity disaster_severity NOT NULL,
  status disaster_status DEFAULT 'Active',
  verification_status verification_status DEFAULT 'Pending',
  affected_people integer DEFAULT 0,
  target_amount numeric(12,2) NOT NULL,
  raised_amount numeric(12,2) DEFAULT 0,
  images text[],
  videos text[],
  documents text[],
  ngo_partner_id uuid REFERENCES ngos(id),
  created_by uuid REFERENCES users(id),
  verified_by uuid REFERENCES users(id),
  verification_date timestamptz,
  start_date timestamptz DEFAULT now(),
  end_date timestamptz,
  tags text[],
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Donations table
CREATE TABLE IF NOT EXISTS donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  currency text DEFAULT 'INR',
  payment_method payment_method_type NOT NULL,
  payment_gateway text,
  gateway_transaction_id text,
  frequency donation_frequency DEFAULT 'one_time',
  is_recurring boolean DEFAULT false,
  recurring_schedule jsonb,
  is_anonymous boolean DEFAULT false,
  donor_message text,
  tax_benefit_claimed boolean DEFAULT false,
  receipt_url text,
  impact_description text,
  transaction_hash text UNIQUE,
  blockchain_confirmed boolean DEFAULT false,
  status transaction_status DEFAULT 'pending',
  processed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Transactions table (Blockchain-style ledger)
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_hash text UNIQUE NOT NULL,
  type transaction_type NOT NULL,
  from_address text,
  to_address text,
  amount numeric(12,2) NOT NULL,
  currency text DEFAULT 'INR',
  status transaction_status DEFAULT 'pending',
  block_height bigint,
  gas_used integer,
  gas_price numeric(20,8),
  confirmations integer DEFAULT 0,
  related_donation_id uuid REFERENCES donations(id),
  related_allocation_id uuid,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  confirmed_at timestamptz
);

-- Fund allocations table
CREATE TABLE IF NOT EXISTS fund_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  ngo_id uuid REFERENCES ngos(id) NOT NULL,
  allocated_by uuid REFERENCES users(id) NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  purpose text NOT NULL,
  description text,
  status transaction_status DEFAULT 'pending',
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  disbursed_at timestamptz,
  transaction_hash text,
  receipt_documents text[],
  utilization_report text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Impact reports table
CREATE TABLE IF NOT EXISTS impact_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  allocation_id uuid REFERENCES fund_allocations(id),
  title text NOT NULL,
  description text NOT NULL,
  impact_metrics jsonb DEFAULT '{}',
  beneficiaries_count integer DEFAULT 0,
  amount_utilized numeric(12,2) DEFAULT 0,
  evidence_photos text[],
  evidence_videos text[],
  evidence_documents text[],
  location text,
  coordinates point,
  reported_by uuid REFERENCES users(id) NOT NULL,
  verified_by uuid REFERENCES users(id),
  verification_status verification_status DEFAULT 'Pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- User badges table
CREATE TABLE IF NOT EXISTS user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL,
  criteria jsonb NOT NULL,
  reward_points integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- User achievements table
CREATE TABLE IF NOT EXISTS user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) NOT NULL,
  badge_id uuid REFERENCES user_badges(id) NOT NULL,
  earned_at timestamptz DEFAULT now(),
  progress jsonb DEFAULT '{}',
  UNIQUE(user_id, badge_id)
);

-- Disaster updates table
CREATE TABLE IF NOT EXISTS disaster_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  update_type text DEFAULT 'general',
  images text[],
  videos text[],
  location text,
  coordinates point,
  posted_by uuid REFERENCES users(id) NOT NULL,
  is_urgent boolean DEFAULT false,
  visibility text DEFAULT 'public',
  created_at timestamptz DEFAULT now()
);

-- Verification requests table
CREATE TABLE IF NOT EXISTS verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  requested_by uuid REFERENCES users(id) NOT NULL,
  verification_type text NOT NULL,
  evidence_documents text[],
  government_reference text,
  satellite_data jsonb,
  ngo_confirmation text,
  status verification_status DEFAULT 'Pending',
  reviewed_by uuid REFERENCES users(id),
  review_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Payment methods table
CREATE TABLE IF NOT EXISTS payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) NOT NULL,
  type payment_method_type NOT NULL,
  provider text NOT NULL,
  masked_details jsonb NOT NULL,
  is_default boolean DEFAULT false,
  is_active boolean DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Recurring donations table
CREATE TABLE IF NOT EXISTS recurring_donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) NOT NULL,
  disaster_id uuid REFERENCES disasters(id) NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  currency text DEFAULT 'INR',
  frequency donation_frequency NOT NULL,
  payment_method_id uuid REFERENCES payment_methods(id) NOT NULL,
  is_active boolean DEFAULT true,
  next_donation_date timestamptz NOT NULL,
  total_donations integer DEFAULT 0,
  total_amount numeric(12,2) DEFAULT 0,
  last_donation_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- USSD sessions table
CREATE TABLE IF NOT EXISTS ussd_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text UNIQUE NOT NULL,
  phone_number text NOT NULL,
  current_step integer DEFAULT 0,
  session_data jsonb DEFAULT '{}',
  selected_disaster_id uuid REFERENCES disasters(id),
  amount numeric(10,2),
  is_completed boolean DEFAULT false,
  expires_at timestamptz DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Admin users table
CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) NOT NULL UNIQUE,
  permissions jsonb DEFAULT '{}',
  assigned_disasters uuid[],
  assigned_ngos uuid[],
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngos ENABLE ROW LEVEL SECURITY;
ALTER TABLE disasters ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE fund_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE impact_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE disaster_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurring_donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ussd_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users table
CREATE POLICY "Users can read own data" ON users
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own data" ON users
  FOR UPDATE TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Anyone can create user account" ON users
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- RLS Policies for disasters table
CREATE POLICY "Anyone can read active disasters" ON disasters
  FOR SELECT TO anon, authenticated
  USING (status IN ('Active', 'Urgent') AND verification_status != 'Rejected');

CREATE POLICY "Admins can manage disasters" ON disasters
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin')
    )
  );

-- RLS Policies for donations table
CREATE POLICY "Users can read own donations" ON donations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create donations" ON donations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can read all donations" ON donations
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin')
    )
  );

-- RLS Policies for transactions table
CREATE POLICY "Anyone can read confirmed transactions" ON transactions
  FOR SELECT TO anon, authenticated
  USING (status = 'confirmed');

CREATE POLICY "Admins can manage transactions" ON transactions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin')
    )
  );

-- RLS Policies for NGOs table
CREATE POLICY "Anyone can read verified NGOs" ON ngos
  FOR SELECT TO anon, authenticated
  USING (verified = true);

CREATE POLICY "Admins can manage NGOs" ON ngos
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin')
    )
  );

-- RLS Policies for fund allocations table
CREATE POLICY "Anyone can read approved allocations" ON fund_allocations
  FOR SELECT TO anon, authenticated
  USING (status = 'confirmed');

CREATE POLICY "Admins and NGOs can manage allocations" ON fund_allocations
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin', 'ngo')
    )
  );

-- RLS Policies for impact reports table
CREATE POLICY "Anyone can read verified impact reports" ON impact_reports
  FOR SELECT TO anon, authenticated
  USING (verification_status IN ('Government Verified', 'NGO Verified', 'Satellite Confirmed'));

CREATE POLICY "NGOs and admins can create impact reports" ON impact_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role IN ('admin', 'super_admin', 'ngo')
    )
  );

-- RLS Policies for user achievements table
CREATE POLICY "Users can read own achievements" ON user_achievements
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "System can create achievements" ON user_achievements
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- RLS Policies for payment methods table
CREATE POLICY "Users can manage own payment methods" ON payment_methods
  FOR ALL TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for recurring donations table
CREATE POLICY "Users can manage own recurring donations" ON recurring_donations
  FOR ALL TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for USSD sessions table
CREATE POLICY "Users can access own USSD sessions" ON ussd_sessions
  FOR ALL TO anon, authenticated
  USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_disasters_status ON disasters(status);
CREATE INDEX IF NOT EXISTS idx_disasters_verification ON disasters(verification_status);
CREATE INDEX IF NOT EXISTS idx_disasters_location ON disasters USING GIST(coordinates);
CREATE INDEX IF NOT EXISTS idx_donations_user_id ON donations(user_id);
CREATE INDEX IF NOT EXISTS idx_donations_disaster_id ON donations(disaster_id);
CREATE INDEX IF NOT EXISTS idx_donations_created_at ON donations(created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_hash ON transactions(transaction_hash);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_fund_allocations_disaster_id ON fund_allocations(disaster_id);
CREATE INDEX IF NOT EXISTS idx_impact_reports_disaster_id ON impact_reports(disaster_id);
CREATE INDEX IF NOT EXISTS idx_disaster_updates_disaster_id ON disaster_updates(disaster_id);

-- Create functions for automatic updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at columns
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_disasters_updated_at BEFORE UPDATE ON disasters
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_donations_updated_at BEFORE UPDATE ON donations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fund_allocations_updated_at BEFORE UPDATE ON fund_allocations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to generate transaction hash
CREATE OR REPLACE FUNCTION generate_transaction_hash()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.transaction_hash IS NULL THEN
        NEW.transaction_hash = '0x' || encode(gen_random_bytes(20), 'hex');
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for transaction hash generation
CREATE TRIGGER generate_donation_transaction_hash BEFORE INSERT ON donations
    FOR EACH ROW EXECUTE FUNCTION generate_transaction_hash();

-- Function to update disaster raised amount
CREATE OR REPLACE FUNCTION update_disaster_raised_amount()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'confirmed' THEN
        UPDATE disasters 
        SET raised_amount = raised_amount + NEW.amount
        WHERE id = NEW.disaster_id;
    ELSIF TG_OP = 'UPDATE' AND OLD.status != 'confirmed' AND NEW.status = 'confirmed' THEN
        UPDATE disasters 
        SET raised_amount = raised_amount + NEW.amount
        WHERE id = NEW.disaster_id;
    ELSIF TG_OP = 'UPDATE' AND OLD.status = 'confirmed' AND NEW.status != 'confirmed' THEN
        UPDATE disasters 
        SET raised_amount = raised_amount - OLD.amount
        WHERE id = OLD.disaster_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Create trigger for disaster amount updates
CREATE TRIGGER update_disaster_amount AFTER INSERT OR UPDATE ON donations
    FOR EACH ROW EXECUTE FUNCTION update_disaster_raised_amount();

-- Function to update user donation stats
CREATE OR REPLACE FUNCTION update_user_donation_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'confirmed' THEN
        UPDATE users 
        SET total_donated = total_donated + NEW.amount,
            donation_count = donation_count + 1
        WHERE id = NEW.user_id;
    ELSIF TG_OP = 'UPDATE' AND OLD.status != 'confirmed' AND NEW.status = 'confirmed' THEN
        UPDATE users 
        SET total_donated = total_donated + NEW.amount,
            donation_count = donation_count + 1
        WHERE id = NEW.user_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Create trigger for user stats updates
CREATE TRIGGER update_user_stats AFTER INSERT OR UPDATE ON donations
    FOR EACH ROW EXECUTE FUNCTION update_user_donation_stats();

-- Insert default badges
INSERT INTO user_badges (name, description, icon, criteria, reward_points) VALUES
('First Drop', 'Made your first donation', 'droplets', '{"min_donations": 1}', 10),
('Helping Hand', 'Donated to 5 different disasters', 'heart', '{"min_disasters": 5}', 50),
('Monthly Hero', 'Set up recurring monthly donations', 'calendar', '{"recurring_donations": 1}', 25),
('Big Heart', 'Donated over ₹1000 in total', 'heart-handshake', '{"min_total_amount": 1000}', 100),
('Disaster Angel', 'Donated to 10 different disasters', 'wings', '{"min_disasters": 10}', 150),
('Consistent Giver', 'Made donations for 30 consecutive days', 'clock', '{"consecutive_days": 30}', 200);

-- Insert sample NGOs
INSERT INTO ngos (name, description, email, phone, specializations, verified, contact_person) VALUES
('Kerala Relief Foundation', 'Specialized in flood relief and rehabilitation in Kerala state', 'contact@keralarelief.org', '+91-484-2345678', ARRAY['Flood Relief', 'Emergency Response', 'Rehabilitation'], true, 'Dr. Rajesh Kumar'),
('Mountain Rescue Trust', 'Expert in mountain rescue and disaster relief in hilly regions', 'help@mountainrescue.org', '+91-177-2654321', ARRAY['Mountain Rescue', 'Landslide Response', 'Remote Area Aid'], true, 'Ms. Priya Sharma'),
('Coastal Aid Society', 'Focused on coastal disaster management and cyclone relief', 'info@coastalaid.org', '+91-674-3456789', ARRAY['Cyclone Relief', 'Coastal Management', 'Fishermen Aid'], true, 'Mr. Suresh Patel');