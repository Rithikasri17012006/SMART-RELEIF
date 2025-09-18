import { supabase } from '../lib/supabase';

export class PaymentService {
  // Initialize payment for different gateways
  static async initializePayment(paymentData: {
    amount: number;
    currency: string;
    paymentMethod: string;
    donationId: string;
    userId?: string;
    metadata?: any;
  }) {
    try {
      const { amount, currency, paymentMethod, donationId, userId, metadata } = paymentData;

      switch (paymentMethod) {
        case 'UPI':
          return await this.initializeUPIPayment(amount, currency, donationId, metadata);
        case 'Card':
          return await this.initializeCardPayment(amount, currency, donationId, metadata);
        case 'Wallet':
          return await this.initializeWalletPayment(amount, currency, donationId, metadata);
        case 'PayPal':
          return await this.initializePayPalPayment(amount, currency, donationId, metadata);
        case 'Crypto':
          return await this.initializeCryptoPayment(amount, currency, donationId, metadata);
        default:
          throw new Error('Unsupported payment method');
      }
    } catch (error) {
      console.error('Initialize payment error:', error);
      throw error;
    }
  }

  // UPI Payment Integration (Razorpay)
  private static async initializeUPIPayment(amount: number, currency: string, donationId: string, metadata: any) {
    try {
      // In a real implementation, you would call Razorpay API
      const paymentData = {
        gateway: 'razorpay',
        paymentId: `rzp_${Date.now()}`,
        amount: amount * 100, // Razorpay expects amount in paise
        currency,
        method: 'upi',
        status: 'created',
        metadata: {
          donationId,
          ...metadata
        }
      };

      // Simulate payment processing
      setTimeout(async () => {
        await this.confirmPayment(donationId, {
          transactionId: paymentData.paymentId,
          status: 'success',
          gateway: 'razorpay'
        });
      }, 2000);

      return paymentData;
    } catch (error) {
      console.error('UPI payment initialization error:', error);
      throw error;
    }
  }

  // Card Payment Integration (Stripe/Razorpay)
  private static async initializeCardPayment(amount: number, currency: string, donationId: string, metadata: any) {
    try {
      // In a real implementation, you would call Stripe/Razorpay API
      const paymentData = {
        gateway: 'stripe',
        paymentId: `pi_${Date.now()}`,
        clientSecret: `pi_${Date.now()}_secret_${Math.random().toString(36).substr(2, 9)}`,
        amount: amount * 100,
        currency: currency.toLowerCase(),
        method: 'card',
        status: 'requires_payment_method',
        metadata: {
          donationId,
          ...metadata
        }
      };

      return paymentData;
    } catch (error) {
      console.error('Card payment initialization error:', error);
      throw error;
    }
  }

  // Wallet Payment Integration
  private static async initializeWalletPayment(amount: number, currency: string, donationId: string, metadata: any) {
    try {
      const paymentData = {
        gateway: 'paytm',
        paymentId: `ptm_${Date.now()}`,
        amount,
        currency,
        method: 'wallet',
        status: 'created',
        redirectUrl: `https://securegw.paytm.in/theia/processTransaction?ORDER_ID=ptm_${Date.now()}`,
        metadata: {
          donationId,
          ...metadata
        }
      };

      return paymentData;
    } catch (error) {
      console.error('Wallet payment initialization error:', error);
      throw error;
    }
  }

  // PayPal Payment Integration
  private static async initializePayPalPayment(amount: number, currency: string, donationId: string, metadata: any) {
    try {
      const paymentData = {
        gateway: 'paypal',
        paymentId: `PAYID-${Date.now()}`,
        amount,
        currency,
        method: 'paypal',
        status: 'created',
        approvalUrl: `https://www.sandbox.paypal.com/checkoutnow?token=EC-${Date.now()}`,
        metadata: {
          donationId,
          ...metadata
        }
      };

      return paymentData;
    } catch (error) {
      console.error('PayPal payment initialization error:', error);
      throw error;
    }
  }

  // Cryptocurrency Payment Integration
  private static async initializeCryptoPayment(amount: number, currency: string, donationId: string, metadata: any) {
    try {
      // Convert fiat to crypto amount (simplified)
      const cryptoAmount = currency === 'INR' ? amount / 4000000 : amount / 50000; // Rough BTC conversion
      
      const paymentData = {
        gateway: 'blockchain',
        paymentId: `btc_${Date.now()}`,
        amount: cryptoAmount,
        currency: 'BTC',
        method: 'crypto',
        status: 'pending',
        walletAddress: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', // Example address
        qrCode: `bitcoin:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa?amount=${cryptoAmount}`,
        metadata: {
          donationId,
          originalAmount: amount,
          originalCurrency: currency,
          ...metadata
        }
      };

      return paymentData;
    } catch (error) {
      console.error('Crypto payment initialization error:', error);
      throw error;
    }
  }

  // Confirm payment after successful processing
  static async confirmPayment(donationId: string, paymentResult: {
    transactionId: string;
    status: string;
    gateway: string;
    metadata?: any;
  }) {
    try {
      // Update donation status
      const { data: donation, error: donationError } = await supabase
        .from('donations')
        .update({
          status: paymentResult.status === 'success' ? 'confirmed' : 'failed',
          gateway_transaction_id: paymentResult.transactionId,
          payment_gateway: paymentResult.gateway,
          processed_at: new Date().toISOString(),
          blockchain_confirmed: true
        })
        .eq('id', donationId)
        .select()
        .single();

      if (donationError) throw donationError;

      // Update corresponding transaction
      await supabase
        .from('transactions')
        .update({
          status: paymentResult.status === 'success' ? 'confirmed' : 'failed',
          confirmed_at: new Date().toISOString(),
          confirmations: paymentResult.status === 'success' ? 1 : 0,
          block_height: Math.floor(Math.random() * 1000000) + 500000,
          gas_used: Math.floor(Math.random() * 50000) + 20000
        })
        .eq('related_donation_id', donationId);

      // Send confirmation notifications
      if (paymentResult.status === 'success') {
        await this.sendPaymentConfirmation(donation);
      }

      return donation;
    } catch (error) {
      console.error('Confirm payment error:', error);
      throw error;
    }
  }

  // Handle payment webhooks
  static async handleWebhook(gateway: string, payload: any, signature: string) {
    try {
      // Verify webhook signature (implementation depends on gateway)
      const isValid = await this.verifyWebhookSignature(gateway, payload, signature);
      
      if (!isValid) {
        throw new Error('Invalid webhook signature');
      }

      // Process webhook based on gateway
      switch (gateway) {
        case 'razorpay':
          return await this.handleRazorpayWebhook(payload);
        case 'stripe':
          return await this.handleStripeWebhook(payload);
        case 'paypal':
          return await this.handlePayPalWebhook(payload);
        default:
          throw new Error('Unsupported gateway webhook');
      }
    } catch (error) {
      console.error('Handle webhook error:', error);
      throw error;
    }
  }

  // Get payment methods for user
  static async getUserPaymentMethods(userId: string) {
    try {
      const { data, error } = await supabase
        .from('payment_methods')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('is_default', { ascending: false });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Get user payment methods error:', error);
      throw error;
    }
  }

  // Save payment method
  static async savePaymentMethod(userId: string, paymentMethodData: {
    type: string;
    provider: string;
    maskedDetails: any;
    isDefault?: boolean;
    expiresAt?: string;
  }) {
    try {
      // If this is set as default, unset other defaults
      if (paymentMethodData.isDefault) {
        await supabase
          .from('payment_methods')
          .update({ is_default: false })
          .eq('user_id', userId);
      }

      const { data, error } = await supabase
        .from('payment_methods')
        .insert({
          user_id: userId,
          type: paymentMethodData.type,
          provider: paymentMethodData.provider,
          masked_details: paymentMethodData.maskedDetails,
          is_default: paymentMethodData.isDefault || false,
          expires_at: paymentMethodData.expiresAt,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Save payment method error:', error);
      throw error;
    }
  }

  // Private helper methods
  private static async verifyWebhookSignature(gateway: string, payload: any, signature: string): Promise<boolean> {
    // Implementation would depend on the specific gateway's signature verification
    // This is a simplified version
    return true;
  }

  private static async handleRazorpayWebhook(payload: any) {
    const { event, payload: eventPayload } = payload;
    
    if (event === 'payment.captured') {
      const payment = eventPayload.payment.entity;
      const donationId = payment.notes?.donationId;
      
      if (donationId) {
        await this.confirmPayment(donationId, {
          transactionId: payment.id,
          status: 'success',
          gateway: 'razorpay'
        });
      }
    }
  }

  private static async handleStripeWebhook(payload: any) {
    const { type, data } = payload;
    
    if (type === 'payment_intent.succeeded') {
      const paymentIntent = data.object;
      const donationId = paymentIntent.metadata?.donationId;
      
      if (donationId) {
        await this.confirmPayment(donationId, {
          transactionId: paymentIntent.id,
          status: 'success',
          gateway: 'stripe'
        });
      }
    }
  }

  private static async handlePayPalWebhook(payload: any) {
    const { event_type, resource } = payload;
    
    if (event_type === 'PAYMENT.CAPTURE.COMPLETED') {
      const donationId = resource.custom_id;
      
      if (donationId) {
        await this.confirmPayment(donationId, {
          transactionId: resource.id,
          status: 'success',
          gateway: 'paypal'
        });
      }
    }
  }

  private static async sendPaymentConfirmation(donation: any) {
    try {
      // In a real implementation, you would send email/SMS notifications
      console.log('Sending payment confirmation for donation:', donation.id);
      
      // You could integrate with email services like SendGrid, AWS SES, etc.
      // You could integrate with SMS services like Twilio, AWS SNS, etc.
      
      return true;
    } catch (error) {
      console.error('Send payment confirmation error:', error);
    }
  }
}