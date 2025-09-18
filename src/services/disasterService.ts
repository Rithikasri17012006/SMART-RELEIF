import { supabase } from '../lib/supabase';
import { Disaster } from '../types';

export class DisasterService {
  // Get all disasters with filters
  static async getDisasters(filters: {
    status?: string;
    severity?: string;
    verification?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    try {
      let query = supabase
        .from('disasters')
        .select(`
          *,
          ngos (
            id,
            name,
            verified
          )
        `);

      // Apply filters
      if (filters.status && filters.status !== 'All') {
        query = query.eq('status', filters.status);
      }

      if (filters.severity && filters.severity !== 'All') {
        query = query.eq('severity', filters.severity);
      }

      if (filters.verification && filters.verification !== 'All') {
        query = query.eq('verification_status', filters.verification);
      }

      if (filters.search) {
        query = query.or(`title.ilike.%${filters.search}%,location.ilike.%${filters.search}%`);
      }

      // Apply pagination
      const limit = filters.limit || 50;
      const offset = filters.offset || 0;
      query = query.range(offset, offset + limit - 1);

      // Order by creation date
      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get disasters error:', error);
      throw error;
    }
  }

  // Get single disaster by ID
  static async getDisasterById(id: string) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .select(`
          *,
          ngos (
            id,
            name,
            description,
            verified,
            contact_person,
            email,
            phone
          ),
          users!disasters_created_by_fkey (
            id,
            name,
            role
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get disaster by ID error:', error);
      throw error;
    }
  }

  // Create new disaster
  static async createDisaster(disasterData: Partial<Disaster>, createdBy: string) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .insert({
          ...disasterData,
          created_by: createdBy,
          status: 'Active',
          verification_status: 'Pending',
          raised_amount: 0,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      // Create verification request
      await supabase
        .from('verification_requests')
        .insert({
          disaster_id: data.id,
          requested_by: createdBy,
          verification_type: 'initial',
          status: 'Pending'
        });

      return data;
    } catch (error) {
      console.error('Create disaster error:', error);
      throw error;
    }
  }

  // Update disaster
  static async updateDisaster(id: string, updates: Partial<Disaster>) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Update disaster error:', error);
      throw error;
    }
  }

  // Verify disaster
  static async verifyDisaster(id: string, verificationData: {
    status: string;
    verifiedBy: string;
    notes?: string;
  }) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .update({
          verification_status: verificationData.status,
          verified_by: verificationData.verifiedBy,
          verification_date: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      // Update verification request
      await supabase
        .from('verification_requests')
        .update({
          status: verificationData.status,
          reviewed_by: verificationData.verifiedBy,
          review_notes: verificationData.notes,
          updated_at: new Date().toISOString()
        })
        .eq('disaster_id', id);

      return data;
    } catch (error) {
      console.error('Verify disaster error:', error);
      throw error;
    }
  }

  // Get disaster updates
  static async getDisasterUpdates(disasterId: string, limit = 20, offset = 0) {
    try {
      const { data, error } = await supabase
        .from('disaster_updates')
        .select(`
          *,
          users (
            id,
            name,
            role
          )
        `)
        .eq('disaster_id', disasterId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get disaster updates error:', error);
      throw error;
    }
  }

  // Create disaster update
  static async createDisasterUpdate(updateData: {
    disaster_id: string;
    title: string;
    content: string;
    update_type?: string;
    images?: string[];
    videos?: string[];
    location?: string;
    coordinates?: any;
    posted_by: string;
    is_urgent?: boolean;
  }) {
    try {
      const { data, error } = await supabase
        .from('disaster_updates')
        .insert({
          ...updateData,
          created_at: new Date().toISOString()
        })
        .select(`
          *,
          users (
            id,
            name,
            role
          )
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Create disaster update error:', error);
      throw error;
    }
  }

  // Get disaster statistics
  static async getDisasterStats(disasterId: string) {
    try {
      // Get donation stats
      const { data: donations, error: donationError } = await supabase
        .from('donations')
        .select('amount, user_id, created_at')
        .eq('disaster_id', disasterId)
        .eq('status', 'confirmed');

      if (donationError) throw donationError;

      // Get fund allocation stats
      const { data: allocations, error: allocationError } = await supabase
        .from('fund_allocations')
        .select('amount, created_at')
        .eq('disaster_id', disasterId)
        .eq('status', 'confirmed');

      if (allocationError) throw allocationError;

      const totalDonations = donations?.reduce((sum, d) => sum + d.amount, 0) || 0;
      const totalAllocated = allocations?.reduce((sum, a) => sum + a.amount, 0) || 0;
      const uniqueDonors = new Set(donations?.map(d => d.user_id)).size || 0;
      const donationCount = donations?.length || 0;

      return {
        totalDonations,
        totalAllocated,
        remainingFunds: totalDonations - totalAllocated,
        uniqueDonors,
        donationCount,
        averageDonation: donationCount > 0 ? totalDonations / donationCount : 0,
        recentDonations: donations?.slice(-5) || []
      };
    } catch (error) {
      console.error('Get disaster stats error:', error);
      throw error;
    }
  }

  // Search disasters by location/coordinates
  static async searchDisastersByLocation(latitude: number, longitude: number, radiusKm = 100) {
    try {
      // Using PostGIS functions for geospatial queries
      const { data, error } = await supabase
        .rpc('disasters_within_radius', {
          lat: latitude,
          lng: longitude,
          radius_km: radiusKm
        });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Search disasters by location error:', error);
      throw error;
    }
  }

  // Get trending disasters
  static async getTrendingDisasters(limit = 10) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .select(`
          *,
          ngos (
            id,
            name,
            verified
          )
        `)
        .in('status', ['Active', 'Urgent'])
        .neq('verification_status', 'Rejected')
        .order('raised_amount', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get trending disasters error:', error);
      throw error;
    }
  }

  // Get disasters by NGO
  static async getDisastersByNGO(ngoId: string, limit = 20, offset = 0) {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .select(`
          *,
          ngos (
            id,
            name,
            verified
          )
        `)
        .eq('ngo_partner_id', ngoId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get disasters by NGO error:', error);
      throw error;
    }
  }
}