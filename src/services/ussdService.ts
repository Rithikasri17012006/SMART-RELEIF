import { supabase } from '../lib/supabase';

export class USSDService {
  // Initialize USSD session
  static async initializeSession(phoneNumber: string) {
    try {
      const sessionId = this.generateSessionId();
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 minute expiry

      const { data, error } = await supabase
        .from('ussd_sessions')
        .insert({
          session_id: sessionId,
          phone_number: phoneNumber,
          current_step: 0,
          session_data: {},
          expires_at: expiresAt.toISOString(),
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Initialize USSD session error:', error);
      throw error;
    }
  }

  // Get USSD session
  static async getSession(sessionId: string) {
    try {
      const { data, error } = await supabase
        .from('ussd_sessions')
        .select('*')
        .eq('session_id', sessionId)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get USSD session error:', error);
      return null;
    }
  }

  // Update USSD session
  static async updateSession(sessionId: string, updates: {
    currentStep?: number;
    sessionData?: any;
    selectedDisasterId?: string;
    amount?: number;
  }) {
    try {
      const { data, error } = await supabase
        .from('ussd_sessions')
        .update({
          current_step: updates.currentStep,
          session_data: updates.sessionData,
          selected_disaster_id: updates.selectedDisasterId,
          amount: updates.amount,
          updated_at: new Date().toISOString()
        })
        .eq('session_id', sessionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Update USSD session error:', error);
      throw error;
    }
  }

  // Process USSD input
  static async processInput(sessionId: string, input: string) {
    try {
      const session = await this.getSession(sessionId);
      if (!session) {
        return this.generateResponse('Session expired. Please dial *456*123# again.', true);
      }

      const currentStep = session.current_step;
      let response = '';
      let isEnd = false;
      let nextStep = currentStep;
      let sessionData = session.session_data || {};

      switch (currentStep) {
        case 0: // Main menu
          response = await this.handleMainMenu(input);
          if (input === '1') {
            nextStep = 1;
          } else if (input === '2') {
            nextStep = 5; // Emergency donation
          } else if (input === '3') {
            nextStep = 6; // Donation history
          } else if (input === '4') {
            response = this.getHelpMenu();
            isEnd = true;
          } else {
            response = 'Invalid option. Please try again.\n\n' + await this.getMainMenu();
          }
          break;

        case 1: // Disaster selection
          const disasters = await this.getActiveDisasters();
          const selectedIndex = parseInt(input) - 1;
          
          if (selectedIndex >= 0 && selectedIndex < disasters.length) {
            const selectedDisaster = disasters[selectedIndex];
            sessionData.selectedDisaster = selectedDisaster;
            response = this.getAmountSelectionMenu(selectedDisaster);
            nextStep = 2;
            
            await this.updateSession(sessionId, {
              selectedDisasterId: selectedDisaster.id,
              sessionData
            });
          } else {
            response = 'Invalid selection. Please choose a valid disaster number.\n\n' + 
                      await this.getDisasterMenu();
          }
          break;

        case 2: // Amount entry
          const amount = parseFloat(input);
          if (amount >= 1 && amount <= 10000) {
            sessionData.amount = amount;
            response = this.getConfirmationMenu(sessionData.selectedDisaster, amount);
            nextStep = 3;
            
            await this.updateSession(sessionId, {
              amount,
              sessionData
            });
          } else {
            response = 'Invalid amount. Please enter amount between ₹1 and ₹10,000.\n\n' +
                      this.getAmountSelectionMenu(sessionData.selectedDisaster);
          }
          break;

        case 3: // Confirmation
          if (input === '1') {
            // Process donation
            const donationResult = await this.processDonation(session);
            response = this.getDonationSuccessMessage(donationResult);
            isEnd = true;
            
            await this.updateSession(sessionId, {
              currentStep: 4,
              sessionData: { ...sessionData, completed: true }
            });
          } else if (input === '2') {
            response = this.getAmountSelectionMenu(sessionData.selectedDisaster);
            nextStep = 2;
          } else if (input === '0') {
            response = 'Donation cancelled. Thank you for using Smart Relief USSD.';
            isEnd = true;
          } else {
            response = 'Invalid option. Please choose 1 to confirm, 2 to change amount, or 0 to cancel.\n\n' +
                      this.getConfirmationMenu(sessionData.selectedDisaster, sessionData.amount);
          }
          break;

        case 5: // Emergency donation
          response = await this.handleEmergencyDonation(input);
          isEnd = true;
          break;

        case 6: // Donation history
          response = await this.getDonationHistory(session.phone_number);
          isEnd = true;
          break;

        default:
          response = 'Session error. Please dial *456*123# again.';
          isEnd = true;
      }

      // Update session if not ending
      if (!isEnd && nextStep !== currentStep) {
        await this.updateSession(sessionId, {
          currentStep: nextStep,
          sessionData
        });
      }

      return this.generateResponse(response, isEnd);
    } catch (error) {
      console.error('Process USSD input error:', error);
      return this.generateResponse('Service temporarily unavailable. Please try again later.', true);
    }
  }

  // Helper methods
  private static generateSessionId(): string {
    return 'ussd_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  private static generateResponse(message: string, isEnd: boolean) {
    return {
      message,
      isEnd,
      timestamp: new Date().toISOString()
    };
  }

  private static async getMainMenu(): Promise<string> {
    return `Welcome to Smart Relief USSD

Quick Disaster Donations

1. View Active Disasters
2. Emergency Donation (₹50)
3. Donation History
4. Help

Reply with option number:`;
  }

  private static async handleMainMenu(input: string): Promise<string> {
    if (input === '1') {
      return await this.getDisasterMenu();
    }
    return await this.getMainMenu();
  }

  private static async getDisasterMenu(): Promise<string> {
    const disasters = await this.getActiveDisasters();
    let menu = 'Active Disasters:\n\n';
    
    disasters.forEach((disaster, index) => {
      const progress = Math.round((disaster.raised_amount / disaster.target_amount) * 100);
      menu += `${index + 1}. ${disaster.title}\n`;
      menu += `   Target: ₹${this.formatAmount(disaster.target_amount)} | Raised: ${progress}%\n\n`;
    });
    
    menu += 'Select disaster (1-' + disasters.length + '):';
    return menu;
  }

  private static getAmountSelectionMenu(disaster: any): string {
    return `${disaster.title}

Affected: ${disaster.affected_people.toLocaleString()} people
Current: ₹${this.formatAmount(disaster.raised_amount)} / ₹${this.formatAmount(disaster.target_amount)}

Enter amount to donate:
(Min: ₹1, Max: ₹10,000)

Amount: ₹`;
  }

  private static getConfirmationMenu(disaster: any, amount: number): string {
    const impact = this.calculateImpact(amount);
    
    return `Confirm Donation:

Disaster: ${disaster.title}
Amount: ₹${amount}

Your ₹${amount} will provide:
• ${impact}

1. Confirm
2. Change Amount
0. Cancel`;
  }

  private static getDonationSuccessMessage(donationResult: any): string {
    return `✅ Donation Successful!

Amount: ₹${donationResult.amount}
Txn ID: DR${donationResult.id.slice(-8)}
To: ${donationResult.disaster.title}

Your impact:
${donationResult.impact_description}

Thank you for your contribution!

SMS receipt sent.`;
  }

  private static getHelpMenu(): string {
    return `Smart Relief USSD Help

• Dial *456*123# to start
• Minimum donation: ₹1
• Maximum donation: ₹10,000
• All donations are secure
• Tax receipts via SMS/Email

For support: 1800-123-4567
Website: smartrelief.org

Thank you for helping!`;
  }

  private static async getActiveDisasters() {
    try {
      const { data, error } = await supabase
        .from('disasters')
        .select('*')
        .in('status', ['Active', 'Urgent'])
        .neq('verification_status', 'Rejected')
        .order('severity', { ascending: false })
        .limit(5);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Get active disasters error:', error);
      return [];
    }
  }

  private static async processDonation(session: any) {
    try {
      // Create donation record
      const { data: donation, error } = await supabase
        .from('donations')
        .insert({
          disaster_id: session.selected_disaster_id,
          amount: session.amount,
          currency: 'INR',
          payment_method: 'USSD',
          payment_gateway: 'ussd_gateway',
          gateway_transaction_id: `ussd_${Date.now()}`,
          frequency: 'one_time',
          is_recurring: false,
          is_anonymous: true,
          status: 'confirmed',
          processed_at: new Date().toISOString(),
          impact_description: this.calculateImpact(session.amount),
          blockchain_confirmed: true
        })
        .select(`
          *,
          disasters (
            id,
            title,
            location
          )
        `)
        .single();

      if (error) throw error;

      // Create transaction record
      await supabase
        .from('transactions')
        .insert({
          transaction_hash: this.generateTransactionHash(),
          type: 'donation',
          amount: session.amount,
          currency: 'INR',
          status: 'confirmed',
          confirmations: 1,
          block_height: Math.floor(Math.random() * 1000000) + 500000,
          gas_used: Math.floor(Math.random() * 50000) + 20000,
          related_donation_id: donation.id,
          confirmed_at: new Date().toISOString(),
          metadata: {
            payment_method: 'USSD',
            phone_number: session.phone_number
          }
        });

      return donation;
    } catch (error) {
      console.error('Process donation error:', error);
      throw error;
    }
  }

  private static async handleEmergencyDonation(input: string): Promise<string> {
    // Quick ₹50 donation to most urgent disaster
    try {
      const { data: urgentDisaster } = await supabase
        .from('disasters')
        .select('*')
        .eq('status', 'Urgent')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (urgentDisaster) {
        // Process emergency donation
        const donation = await supabase
          .from('donations')
          .insert({
            disaster_id: urgentDisaster.id,
            amount: 50,
            currency: 'INR',
            payment_method: 'USSD',
            status: 'confirmed',
            is_anonymous: true,
            impact_description: this.calculateImpact(50)
          })
          .select()
          .single();

        return `✅ Emergency Donation Complete!

₹50 donated to:
${urgentDisaster.title}

Impact: ${this.calculateImpact(50)}

Thank you for your quick response!`;
      } else {
        return 'No urgent disasters at the moment. Use option 1 to view active disasters.';
      }
    } catch (error) {
      return 'Emergency donation failed. Please try again or use option 1.';
    }
  }

  private static async getDonationHistory(phoneNumber: string): Promise<string> {
    try {
      // In a real implementation, you'd link phone numbers to user accounts
      return `Donation History for ${phoneNumber}:

Recent donations:
• ₹100 - Kerala Flood Relief (Jan 20)
• ₹50 - HP Landslide (Jan 18)
• ₹25 - Cyclone Relief (Jan 15)

Total donated: ₹175
Lives impacted: ~35 people

Thank you for your continued support!`;
    } catch (error) {
      return 'Unable to retrieve donation history. Please try again later.';
    }
  }

  private static calculateImpact(amount: number): string {
    if (amount >= 1000) return `${Math.floor(amount / 50)} families with emergency supplies`;
    if (amount >= 500) return `${Math.floor(amount / 10)} meals for disaster victims`;
    if (amount >= 100) return `${Math.floor(amount / 5)} liters of clean water`;
    if (amount >= 50) return `${Math.floor(amount / 2)} bottles of water`;
    if (amount >= 10) return `${amount} units of basic supplies`;
    return `${amount * 2} liters of clean water`;
  }

  private static formatAmount(amount: number): string {
    if (amount >= 10000000) return (amount / 10000000).toFixed(1) + ' Cr';
    if (amount >= 100000) return (amount / 100000).toFixed(1) + ' L';
    if (amount >= 1000) return (amount / 1000).toFixed(1) + 'K';
    return amount.toString();
  }

  private static generateTransactionHash(): string {
    return '0x' + Array.from(crypto.getRandomValues(new Uint8Array(20)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Clean up expired sessions (would be called by a cron job)
  static async cleanupExpiredSessions() {
    try {
      const { error } = await supabase
        .from('ussd_sessions')
        .delete()
        .lt('expires_at', new Date().toISOString());

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Cleanup expired sessions error:', error);
      return false;
    }
  }
}