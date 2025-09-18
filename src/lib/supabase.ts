import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          phone?: string;
          name: string;
          avatar_url?: string;
          role: 'donor' | 'admin' | 'ngo' | 'super_admin';
          is_verified: boolean;
          is_anonymous: boolean;
          total_donated: number;
          donation_count: number;
          joined_at: string;
          last_login?: string;
          email_verified: boolean;
          phone_verified: boolean;
          kyc_verified: boolean;
          notification_preferences: any;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          phone?: string;
          name: string;
          avatar_url?: string;
          role?: 'donor' | 'admin' | 'ngo' | 'super_admin';
          is_verified?: boolean;
          is_anonymous?: boolean;
          total_donated?: number;
          donation_count?: number;
          joined_at?: string;
          last_login?: string;
          email_verified?: boolean;
          phone_verified?: boolean;
          kyc_verified?: boolean;
          notification_preferences?: any;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          phone?: string;
          name?: string;
          avatar_url?: string;
          role?: 'donor' | 'admin' | 'ngo' | 'super_admin';
          is_verified?: boolean;
          is_anonymous?: boolean;
          total_donated?: number;
          donation_count?: number;
          joined_at?: string;
          last_login?: string;
          email_verified?: boolean;
          phone_verified?: boolean;
          kyc_verified?: boolean;
          notification_preferences?: any;
          created_at?: string;
          updated_at?: string;
        };
      };
      disasters: {
        Row: {
          id: string;
          title: string;
          description: string;
          location: string;
          coordinates?: any;
          severity: 'Low' | 'Medium' | 'High' | 'Critical';
          status: 'Active' | 'Completed' | 'Urgent' | 'Suspended';
          verification_status: 'Pending' | 'Government Verified' | 'NGO Verified' | 'Satellite Confirmed' | 'Rejected';
          affected_people: number;
          target_amount: number;
          raised_amount: number;
          images?: string[];
          videos?: string[];
          documents?: string[];
          ngo_partner_id?: string;
          created_by?: string;
          verified_by?: string;
          verification_date?: string;
          start_date: string;
          end_date?: string;
          tags?: string[];
          metadata: any;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description: string;
          location: string;
          coordinates?: any;
          severity: 'Low' | 'Medium' | 'High' | 'Critical';
          status?: 'Active' | 'Completed' | 'Urgent' | 'Suspended';
          verification_status?: 'Pending' | 'Government Verified' | 'NGO Verified' | 'Satellite Confirmed' | 'Rejected';
          affected_people?: number;
          target_amount: number;
          raised_amount?: number;
          images?: string[];
          videos?: string[];
          documents?: string[];
          ngo_partner_id?: string;
          created_by?: string;
          verified_by?: string;
          verification_date?: string;
          start_date?: string;
          end_date?: string;
          tags?: string[];
          metadata?: any;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string;
          location?: string;
          coordinates?: any;
          severity?: 'Low' | 'Medium' | 'High' | 'Critical';
          status?: 'Active' | 'Completed' | 'Urgent' | 'Suspended';
          verification_status?: 'Pending' | 'Government Verified' | 'NGO Verified' | 'Satellite Confirmed' | 'Rejected';
          affected_people?: number;
          target_amount?: number;
          raised_amount?: number;
          images?: string[];
          videos?: string[];
          documents?: string[];
          ngo_partner_id?: string;
          created_by?: string;
          verified_by?: string;
          verification_date?: string;
          start_date?: string;
          end_date?: string;
          tags?: string[];
          metadata?: any;
          created_at?: string;
          updated_at?: string;
        };
      };
      donations: {
        Row: {
          id: string;
          user_id?: string;
          disaster_id: string;
          amount: number;
          currency: string;
          payment_method: 'UPI' | 'Card' | 'Wallet' | 'PayPal' | 'Crypto' | 'Bank Transfer';
          payment_gateway?: string;
          gateway_transaction_id?: string;
          frequency: 'one_time' | 'daily' | 'weekly' | 'monthly' | 'yearly';
          is_recurring: boolean;
          recurring_schedule?: any;
          is_anonymous: boolean;
          donor_message?: string;
          tax_benefit_claimed: boolean;
          receipt_url?: string;
          impact_description?: string;
          transaction_hash?: string;
          blockchain_confirmed: boolean;
          status: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          processed_at?: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          disaster_id: string;
          amount: number;
          currency?: string;
          payment_method: 'UPI' | 'Card' | 'Wallet' | 'PayPal' | 'Crypto' | 'Bank Transfer';
          payment_gateway?: string;
          gateway_transaction_id?: string;
          frequency?: 'one_time' | 'daily' | 'weekly' | 'monthly' | 'yearly';
          is_recurring?: boolean;
          recurring_schedule?: any;
          is_anonymous?: boolean;
          donor_message?: string;
          tax_benefit_claimed?: boolean;
          receipt_url?: string;
          impact_description?: string;
          transaction_hash?: string;
          blockchain_confirmed?: boolean;
          status?: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          processed_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          disaster_id?: string;
          amount?: number;
          currency?: string;
          payment_method?: 'UPI' | 'Card' | 'Wallet' | 'PayPal' | 'Crypto' | 'Bank Transfer';
          payment_gateway?: string;
          gateway_transaction_id?: string;
          frequency?: 'one_time' | 'daily' | 'weekly' | 'monthly' | 'yearly';
          is_recurring?: boolean;
          recurring_schedule?: any;
          is_anonymous?: boolean;
          donor_message?: string;
          tax_benefit_claimed?: boolean;
          receipt_url?: string;
          impact_description?: string;
          transaction_hash?: string;
          blockchain_confirmed?: boolean;
          status?: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          processed_at?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      transactions: {
        Row: {
          id: string;
          transaction_hash: string;
          type: 'donation' | 'allocation' | 'refund' | 'fee';
          from_address?: string;
          to_address?: string;
          amount: number;
          currency: string;
          status: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          block_height?: number;
          gas_used?: number;
          gas_price?: number;
          confirmations: number;
          related_donation_id?: string;
          related_allocation_id?: string;
          metadata: any;
          created_at: string;
          confirmed_at?: string;
        };
        Insert: {
          id?: string;
          transaction_hash: string;
          type: 'donation' | 'allocation' | 'refund' | 'fee';
          from_address?: string;
          to_address?: string;
          amount: number;
          currency?: string;
          status?: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          block_height?: number;
          gas_used?: number;
          gas_price?: number;
          confirmations?: number;
          related_donation_id?: string;
          related_allocation_id?: string;
          metadata?: any;
          created_at?: string;
          confirmed_at?: string;
        };
        Update: {
          id?: string;
          transaction_hash?: string;
          type?: 'donation' | 'allocation' | 'refund' | 'fee';
          from_address?: string;
          to_address?: string;
          amount?: number;
          currency?: string;
          status?: 'pending' | 'confirmed' | 'failed' | 'cancelled';
          block_height?: number;
          gas_used?: number;
          gas_price?: number;
          confirmations?: number;
          related_donation_id?: string;
          related_allocation_id?: string;
          metadata?: any;
          created_at?: string;
          confirmed_at?: string;
        };
      };
    };
  };
}