import { supabase } from '../lib/supabase';

export class TransparencyService {
  // Get all transactions for transparency ledger
  static async getTransactions(filters: {
    type?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    try {
      let query = supabase
        .from('transactions')
        .select(`
          *,
          donations (
            id,
            user_id,
            disaster_id,
            amount,
            payment_method,
            disasters (
              id,
              title,
              location
            )
          ),
          fund_allocations (
            id,
            disaster_id,
            ngo_id,
            purpose,
            disasters (
              id,
              title,
              location
            ),
            ngos (
              id,
              name
            )
          )
        `);

      // Apply filters
      if (filters.type && filters.type !== 'All') {
        query = query.eq('type', filters.type.toLowerCase());
      }

      if (filters.status && filters.status !== 'All') {
        query = query.eq('status', filters.status.toLowerCase());
      }

      if (filters.search) {
        query = query.or(`transaction_hash.ilike.%${filters.search}%`);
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
      console.error('Get transactions error:', error);
      throw error;
    }
  }

  // Get transaction by hash
  static async getTransactionByHash(hash: string) {
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select(`
          *,
          donations (
            *,
            disasters (
              id,
              title,
              location
            ),
            users (
              id,
              name
            )
          ),
          fund_allocations (
            *,
            disasters (
              id,
              title,
              location
            ),
            ngos (
              id,
              name
            )
          )
        `)
        .eq('transaction_hash', hash)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get transaction by hash error:', error);
      throw error;
    }
  }

  // Get fund allocations for transparency
  static async getFundAllocations(disasterId?: string, limit = 50, offset = 0) {
    try {
      let query = supabase
        .from('fund_allocations')
        .select(`
          *,
          disasters (
            id,
            title,
            location
          ),
          ngos (
            id,
            name,
            verified
          ),
          users!fund_allocations_allocated_by_fkey (
            id,
            name,
            role
          )
        `);

      if (disasterId) {
        query = query.eq('disaster_id', disasterId);
      }

      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      const { data, error } = await query;

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get fund allocations error:', error);
      throw error;
    }
  }

  // Create fund allocation
  static async createFundAllocation(allocationData: {
    disaster_id: string;
    ngo_id: string;
    allocated_by: string;
    amount: number;
    purpose: string;
    description?: string;
  }) {
    try {
      const { data, error } = await supabase
        .from('fund_allocations')
        .insert({
          ...allocationData,
          status: 'pending',
          created_at: new Date().toISOString()
        })
        .select(`
          *,
          disasters (
            id,
            title,
            location
          ),
          ngos (
            id,
            name
          )
        `)
        .single();

      if (error) throw error;

      // Create corresponding transaction record
      await this.createAllocationTransaction(data);

      return data;
    } catch (error) {
      console.error('Create fund allocation error:', error);
      throw error;
    }
  }

  // Approve fund allocation
  static async approveFundAllocation(allocationId: string, approvedBy: string, notes?: string) {
    try {
      const { data, error } = await supabase
        .from('fund_allocations')
        .update({
          status: 'confirmed',
          approved_by: approvedBy,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', allocationId)
        .select()
        .single();

      if (error) throw error;

      // Update corresponding transaction
      await supabase
        .from('transactions')
        .update({
          status: 'confirmed',
          confirmed_at: new Date().toISOString(),
          confirmations: 1,
          block_height: Math.floor(Math.random() * 1000000) + 500000
        })
        .eq('related_allocation_id', allocationId);

      return data;
    } catch (error) {
      console.error('Approve fund allocation error:', error);
      throw error;
    }
  }

  // Get impact reports
  static async getImpactReports(disasterId?: string, limit = 20, offset = 0) {
    try {
      let query = supabase
        .from('impact_reports')
        .select(`
          *,
          disasters (
            id,
            title,
            location
          ),
          fund_allocations (
            id,
            amount,
            purpose
          ),
          users!impact_reports_reported_by_fkey (
            id,
            name,
            role
          )
        `);

      if (disasterId) {
        query = query.eq('disaster_id', disasterId);
      }

      query = query
        .in('verification_status', ['Government Verified', 'NGO Verified', 'Satellite Confirmed'])
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      const { data, error } = await query;

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get impact reports error:', error);
      throw error;
    }
  }

  // Create impact report
  static async createImpactReport(reportData: {
    disaster_id: string;
    allocation_id?: string;
    title: string;
    description: string;
    impact_metrics?: any;
    beneficiaries_count?: number;
    amount_utilized?: number;
    evidence_photos?: string[];
    evidence_videos?: string[];
    evidence_documents?: string[];
    location?: string;
    coordinates?: any;
    reported_by: string;
  }) {
    try {
      const { data, error } = await supabase
        .from('impact_reports')
        .insert({
          ...reportData,
          verification_status: 'Pending',
          created_at: new Date().toISOString()
        })
        .select(`
          *,
          disasters (
            id,
            title,
            location
          ),
          users!impact_reports_reported_by_fkey (
            id,
            name,
            role
          )
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Create impact report error:', error);
      throw error;
    }
  }

  // Verify impact report
  static async verifyImpactReport(reportId: string, verificationData: {
    status: string;
    verified_by: string;
    notes?: string;
  }) {
    try {
      const { data, error } = await supabase
        .from('impact_reports')
        .update({
          verification_status: verificationData.status,
          verified_by: verificationData.verified_by,
          updated_at: new Date().toISOString()
        })
        .eq('id', reportId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Verify impact report error:', error);
      throw error;
    }
  }

  // Get transparency statistics
  static async getTransparencyStats() {
    try {
      // Get transaction counts by type
      const { data: transactionStats, error: transactionError } = await supabase
        .from('transactions')
        .select('type, status, amount')
        .eq('status', 'confirmed');

      if (transactionError) throw transactionError;

      // Get fund allocation stats
      const { data: allocationStats, error: allocationError } = await supabase
        .from('fund_allocations')
        .select('amount, status')
        .eq('status', 'confirmed');

      if (allocationError) throw allocationError;

      // Get impact report stats
      const { data: impactStats, error: impactError } = await supabase
        .from('impact_reports')
        .select('beneficiaries_count, amount_utilized')
        .in('verification_status', ['Government Verified', 'NGO Verified', 'Satellite Confirmed']);

      if (impactError) throw impactError;

      const totalTransactions = transactionStats?.length || 0;
      const totalDonations = transactionStats?.filter(t => t.type === 'donation').length || 0;
      const totalAllocations = transactionStats?.filter(t => t.type === 'allocation').length || 0;
      const totalFundsAllocated = allocationStats?.reduce((sum, a) => sum + a.amount, 0) || 0;
      const totalBeneficiaries = impactStats?.reduce((sum, r) => sum + (r.beneficiaries_count || 0), 0) || 0;
      const totalUtilized = impactStats?.reduce((sum, r) => sum + (r.amount_utilized || 0), 0) || 0;

      return {
        totalTransactions,
        totalDonations,
        totalAllocations,
        totalFundsAllocated,
        totalBeneficiaries,
        totalUtilized,
        transparencyScore: this.calculateTransparencyScore(transactionStats, allocationStats, impactStats)
      };
    } catch (error) {
      console.error('Get transparency stats error:', error);
      throw error;
    }
  }

  // Get blockchain verification status
  static async getBlockchainStatus() {
    try {
      const { data: recentTransactions, error } = await supabase
        .from('transactions')
        .select('status, confirmations, block_height, created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      const confirmedTransactions = recentTransactions?.filter(t => t.status === 'confirmed').length || 0;
      const averageConfirmations = recentTransactions?.reduce((sum, t) => sum + (t.confirmations || 0), 0) / (recentTransactions?.length || 1);
      const latestBlockHeight = Math.max(...(recentTransactions?.map(t => t.block_height || 0) || [0]));

      return {
        networkStatus: 'online',
        confirmedTransactions,
        pendingTransactions: (recentTransactions?.length || 0) - confirmedTransactions,
        averageConfirmations: Math.round(averageConfirmations),
        latestBlockHeight,
        averageConfirmationTime: '< 5 seconds',
        networkUptime: '99.9%'
      };
    } catch (error) {
      console.error('Get blockchain status error:', error);
      throw error;
    }
  }

  // Export transparency data
  static async exportTransparencyData(format: 'csv' | 'json' = 'csv', filters: any = {}) {
    try {
      const transactions = await this.getTransactions({ ...filters, limit: 10000 });
      const allocations = await this.getFundAllocations(undefined, 10000);
      const reports = await this.getImpactReports(undefined, 10000);

      const exportData = {
        transactions,
        allocations,
        reports,
        exportedAt: new Date().toISOString(),
        filters
      };

      if (format === 'json') {
        return JSON.stringify(exportData, null, 2);
      } else {
        // Convert to CSV format
        return this.convertToCSV(exportData);
      }
    } catch (error) {
      console.error('Export transparency data error:', error);
      throw error;
    }
  }

  // Private helper methods
  private static async createAllocationTransaction(allocation: any) {
    const transactionHash = this.generateTransactionHash();
    
    await supabase
      .from('transactions')
      .insert({
        transaction_hash: transactionHash,
        type: 'allocation',
        amount: allocation.amount,
        currency: 'INR',
        status: 'pending',
        related_allocation_id: allocation.id,
        confirmations: 0,
        metadata: {
          disaster_id: allocation.disaster_id,
          ngo_id: allocation.ngo_id,
          purpose: allocation.purpose
        }
      });
  }

  private static generateTransactionHash(): string {
    return '0x' + Array.from(crypto.getRandomValues(new Uint8Array(20)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  private static calculateTransparencyScore(transactions: any[], allocations: any[], reports: any[]): number {
    // Simple transparency score calculation
    const transactionScore = (transactions?.length || 0) > 0 ? 30 : 0;
    const allocationScore = (allocations?.length || 0) > 0 ? 30 : 0;
    const reportScore = (reports?.length || 0) > 0 ? 40 : 0;
    
    return Math.min(100, transactionScore + allocationScore + reportScore);
  }

  private static convertToCSV(data: any): string {
    // Simplified CSV conversion
    let csv = 'Type,Hash,Amount,Status,Date\n';
    
    data.transactions?.forEach((tx: any) => {
      csv += `${tx.type},${tx.transaction_hash},${tx.amount},${tx.status},${tx.created_at}\n`;
    });
    
    return csv;
  }
}