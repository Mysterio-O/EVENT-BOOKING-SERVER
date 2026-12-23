import { Role } from '@prisma/client';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayloadData {
  userId: string;
  email: string;
  role: Role;
}

export const signToken = (payload: JwtPayloadData): string => {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
};

export const verifyToken = (token: string): JwtPayloadData => {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayloadData;
};
