import { supabase } from '../lib/supabase';
import { Donation } from '../types';

export class DonationService {
  // Create a new donation
  static async createDonation(donationData: Partial<Donation>) {
    try {
      const { data, error } = await supabase
        .from('donations')
        .insert({
          ...donationData,
          status: 'pending',
          created_at: new Date().toISOString()
        })
        .select(`
          *,
          disasters (
            id,
            title,
            location,
            target_amount,
            raised_amount
          )
        `)
        .single();

      if (error) throw error;

      // Create corresponding transaction record
      await this.createTransactionRecord(data);

      return data;
    } catch (error) {
      console.error('Create donation error:', error);
      throw error;
    }
  }

  // Process payment and confirm donation
  static async confirmDonation(donationId: string, paymentData: any) {
    try {
      const { data, error } = await supabase
        .from('donations')
        .update({
          status: 'confirmed',
          processed_at: new Date().toISOString(),
          gateway_transaction_id: paymentData.transactionId,
          blockchain_confirmed: true
        })
        .eq('id', donationId)
        .select()
        .single();

      if (error) throw error;

      // Update transaction status
      await supabase
        .from('transactions')
        .update({
          status: 'confirmed',
          confirmed_at: new Date().toISOString(),
          confirmations: 1,
          block_height: Math.floor(Math.random() * 1000000) + 500000
        })
        .eq('related_donation_id', donationId);

      // Calculate and update impact description
      const impactDescription = this.calculateImpact(data.amount);
      await supabase
        .from('donations')
        .update({ impact_description: impactDescription })
        .eq('id', donationId);

      // Check for badge achievements
      await this.checkBadgeAchievements(data.user_id);

      return data;
    } catch (error) {
      console.error('Confirm donation error:', error);
      throw error;
    }
  }

  // Get user donations
  static async getUserDonations(userId: string, limit = 50, offset = 0) {
    try {
      const { data, error } = await supabase
        .from('donations')
        .select(`
          *,
          disasters (
            id,
            title,
            location,
            images
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get user donations error:', error);
      throw error;
    }
  }

  // Get disaster donations
  static async getDisasterDonations(disasterId: string, limit = 50, offset = 0) {
    try {
      const { data, error } = await supabase
        .from('donations')
        .select(`
          *,
          users (
            id,
            name,
            avatar_url
          )
        `)
        .eq('disaster_id', disasterId)
        .eq('status', 'confirmed')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get disaster donations error:', error);
      throw error;
    }
  }

  // Get donation statistics
  static async getDonationStats() {
    try {
      const { data: totalStats, error: totalError } = await supabase
        .from('donations')
        .select('amount, user_id')
        .eq('status', 'confirmed');

      if (totalError) throw totalError;

      const { data: disasterCount, error: disasterError } = await supabase
        .from('disasters')
        .select('id')
        .in('status', ['Active', 'Completed', 'Urgent']);

      if (disasterError) throw disasterError;

      const totalDonations = totalStats.reduce((sum, donation) => sum + donation.amount, 0);
      const uniqueDonors = new Set(totalStats.map(d => d.user_id)).size;

      return {
        totalDonations,
        totalDonors: uniqueDonors,
        disastersSupported: disasterCount.length,
        livesImpacted: Math.floor(totalDonations / 10) // Rough estimate
      };
    } catch (error) {
      console.error('Get donation stats error:', error);
      throw error;
    }
  }

  // Create recurring donation
  static async createRecurringDonation(recurringData: any) {
    try {
      const { data, error } = await supabase
        .from('recurring_donations')
        .insert({
          ...recurringData,
          next_donation_date: this.calculateNextDonationDate(recurringData.frequency),
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Create recurring donation error:', error);
      throw error;
    }
  }

  // Process recurring donations (would be called by a cron job)
  static async processRecurringDonations() {
    try {
      const { data: recurringDonations, error } = await supabase
        .from('recurring_donations')
        .select('*')
        .eq('is_active', true)
        .lte('next_donation_date', new Date().toISOString());

      if (error) throw error;

      for (const recurring of recurringDonations) {
        try {
          // Create new donation
          await this.createDonation({
            userId: recurring.user_id,
            disasterId: recurring.disaster_id,
            amount: recurring.amount,
            currency: recurring.currency,
            paymentMethod: 'Card', // From saved payment method
            frequency: recurring.frequency,
            isRecurring: true
          });

          // Update recurring donation
          await supabase
            .from('recurring_donations')
            .update({
              next_donation_date: this.calculateNextDonationDate(recurring.frequency),
              total_donations: recurring.total_donations + 1,
              total_amount: recurring.total_amount + recurring.amount,
              last_donation_at: new Date().toISOString()
            })
            .eq('id', recurring.id);
        } catch (error) {
          console.error(`Failed to process recurring donation ${recurring.id}:`, error);
        }
      }

      return recurringDonations.length;
    } catch (error) {
      console.error('Process recurring donations error:', error);
      throw error;
    }
  }

  // Private helper methods
  private static async createTransactionRecord(donation: any) {
    const transactionHash = donation.transaction_hash || this.generateTransactionHash();
    
    await supabase
      .from('transactions')
      .insert({
        transaction_hash: transactionHash,
        type: 'donation',
        amount: donation.amount,
        currency: donation.currency,
        status: 'pending',
        related_donation_id: donation.id,
        confirmations: 0,
        metadata: {
          payment_method: donation.payment_method,
          disaster_id: donation.disaster_id
        }
      });
  }

  private static generateTransactionHash(): string {
    return '0x' + Array.from(crypto.getRandomValues(new Uint8Array(20)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  private static calculateImpact(amount: number): string {
    if (amount >= 1000) return `${Math.floor(amount / 50)} families with emergency supplies`;
    if (amount >= 500) return `${Math.floor(amount / 10)} meals for disaster victims`;
    if (amount >= 100) return `${Math.floor(amount / 5)} liters of clean water`;
    if (amount >= 50) return `${Math.floor(amount / 2)} bottles of water`;
    if (amount >= 10) return `${amount} units of basic supplies`;
    return `${amount * 2} liters of clean water`;
  }

  private static calculateNextDonationDate(frequency: string): string {
    const now = new Date();
    switch (frequency) {
      case 'daily':
        now.setDate(now.getDate() + 1);
        break;
      case 'weekly':
        now.setDate(now.getDate() + 7);
        break;
      case 'monthly':
        now.setMonth(now.getMonth() + 1);
        break;
      case 'yearly':
        now.setFullYear(now.getFullYear() + 1);
        break;
      default:
        now.setMonth(now.getMonth() + 1);
    }
    return now.toISOString();
  }

  private static async checkBadgeAchievements(userId: string) {
    if (!userId) return;

    try {
      // Get user's donation stats
      const { data: donations } = await supabase
        .from('donations')
        .select('disaster_id, amount')
        .eq('user_id', userId)
        .eq('status', 'confirmed');

      if (!donations) return;

      const totalDonations = donations.length;
      const uniqueDisasters = new Set(donations.map(d => d.disaster_id)).size;
      const totalAmount = donations.reduce((sum, d) => sum + d.amount, 0);

      // Get available badges
      const { data: badges } = await supabase
        .from('user_badges')
        .select('*')
        .eq('is_active', true);

      if (!badges) return;

      // Check each badge criteria
      for (const badge of badges) {
        const criteria = badge.criteria;
        let shouldAward = false;

        if (criteria.min_donations && totalDonations >= criteria.min_donations) {
          shouldAward = true;
        }
        if (criteria.min_disasters && uniqueDisasters >= criteria.min_disasters) {
          shouldAward = true;
        }
        if (criteria.min_total_amount && totalAmount >= criteria.min_total_amount) {
          shouldAward = true;
        }

        if (shouldAward) {
          // Check if user already has this badge
          const { data: existingAchievement } = await supabase
            .from('user_achievements')
            .select('id')
            .eq('user_id', userId)
            .eq('badge_id', badge.id)
            .single();

          if (!existingAchievement) {
            // Award the badge
            await supabase
              .from('user_achievements')
              .insert({
                user_id: userId,
                badge_id: badge.id,
                earned_at: new Date().toISOString()
              });
          }
        }
      }
    } catch (error) {
      console.error('Check badge achievements error:', error);
    }
  }
}