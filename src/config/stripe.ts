import Stripe from 'stripe';
import { env } from './env';
import { AppError } from '../errors/AppError';

let stripeInstance: Stripe | null = null;

export const getStripeClient = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      500,
      'Stripe secret key is not configured on the server'
    );
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(env.STRIPE_SECRET_KEY);
  }

  return stripeInstance;
};
